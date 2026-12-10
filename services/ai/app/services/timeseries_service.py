"""Time series analysis service - anomaly detection & zero-shot Chronos-Bolt forecasting."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from app.core.config import settings
from app.core.errors import InferenceError, InsufficientDataError, ModelNotLoadedError
from app.core.logging import get_logger
from app.pipelines.anomaly.rule_baseline import (
    detect_anomaly_rate_of_change,
    detect_anomaly_statistical,
    detect_missing_stale_data,
)
from app.pipelines.anomaly.statistical import detect_anomaly_isolation_forest
from app.pipelines.forecasting.chronos_bolt import (
    chronos_bolt_forecast,
    detect_anomaly_chronos_residual,
)
from app.pipelines.forecasting.moving_average import arima_forecast
from app.pipelines.forecasting.persistence import (
    evaluate_forecast_accuracy,
    exponential_smoothing_forecast,
    moving_average_forecast,
    persistence_forecast,
    select_best_baseline,
)
from app.schemas.common import WarningInfo
from app.schemas.timeseries import (
    AnomalyRequest,
    AnomalyResponse,
    AnomalyResult,
    ForecastPoint,
    ForecastRequest,
    ForecastResponse,
    ForecastResult,
)
from app.services.model_registry import model_registry

logger = get_logger("timeseries_service")


class TimeseriesService:
    """Orchestrates anomaly detection (AI-TS-01) and forecasting (AI-TS-02, AI-TS-03)."""

    async def detect_anomaly(self, request: AnomalyRequest) -> AnomalyResponse:
        """Detect sensor anomalies using statistical rules, Chronos residuals, and IF."""
        request_id = str(uuid.uuid4())

        try:
            series = sorted(request.series, key=lambda p: p.measured_at)
            min_points = settings.min_history_points_anomaly
            if len(series) < min_points:
                raise InsufficientDataError(
                    f"Need at least {min_points} data points for anomaly detection",
                    required=min_points,
                    available=len(series),
                    request_id=request_id,
                )

            sensitivity = request.sensitivity or 0.95

            if request.model_name == "isolation_forest":
                overall_score, flags, evidence = detect_anomaly_isolation_forest(series)
                baseline_method = "isolation_forest"
                used_model_name = "isolation_forest"
                used_model_version = "1.1.0"
            else:
                overall_score, flags, evidence = detect_anomaly_statistical(
                    series=series,
                    sensitivity=sensitivity,
                    min_points=min_points,
                )
                baseline_method = "statistical_zscore_iqr"
                used_model_name = "statistical_baseline"
                used_model_version = "1.1.0"

            # Rate-of-change rules
            if request.metric == "TEMPERATURE":
                roc_flags = detect_anomaly_rate_of_change(series, max_rate_per_minute=2.0)
                flags.extend(roc_flags)
                if roc_flags:
                    evidence["rate_of_change_alerts"] = len(roc_flags)
            elif request.metric == "HUMIDITY":
                roc_flags = detect_anomaly_rate_of_change(series, max_rate_per_minute=5.0)
                flags.extend(roc_flags)
                if roc_flags:
                    evidence["rate_of_change_alerts"] = len(roc_flags)

            # Data freshness / gap detection (reference_now = series end when historical batch)
            missing_flags = detect_missing_stale_data(series)
            flags.extend(missing_flags)
            if missing_flags:
                evidence["data_quality_alerts"] = len(missing_flags)

            # Foundation-model forecast residual anomaly detection (Chronos-Bolt-Tiny)
            if len(series) >= 20 and request.model_name != "statistical_only":
                chronos_pipe = model_registry.get_chronos()
                if chronos_pipe is not None:
                    try:
                        _, ch_flags, ch_ev = detect_anomaly_chronos_residual(
                            chronos_pipe,
                            series,
                            sensitivity=sensitivity,
                        )
                        evidence["chronos_residual"] = ch_ev
                        existing_ts = {(f.timestamp, f.rule_triggered) for f in flags}
                        for ch_flag in ch_flags:
                            if (ch_flag.timestamp, ch_flag.rule_triggered) not in existing_ts:
                                flags.append(ch_flag)
                        baseline_method = "statistical_chronos_ensemble"
                        used_model_name = "statistical_chronos_ensemble"
                        used_model_version = f"1.1.0+{settings.chronos_model_id}"
                    except Exception as exc:
                        logger.warning(f"Chronos residual anomaly check skipped: {exc}")

            # Isolation Forest corroboration summary when sufficient points exist
            if len(series) >= 20 and request.model_name != "isolation_forest":
                try:
                    _, if_flags, if_evidence = detect_anomaly_isolation_forest(series)
                    evidence["isolation_forest"] = {
                        "anomaly_count": len(if_flags),
                        "anomaly_rate": if_evidence.get("anomaly_rate", 0.0),
                    }
                except Exception as exc:
                    logger.warning(f"Isolation Forest corroboration failed: {exc}")

            all_scores = [f.anomaly_score for f in flags]
            final_score = max(all_scores) if all_scores else overall_score

            result = AnomalyResult(
                metric=request.metric,
                anomaly_score=final_score,
                flags=flags,
                evaluated_window=[series[0].measured_at, series[-1].measured_at],
                evidence=evidence,
                model_or_rule_version=used_model_version,
                baseline_method=baseline_method,
            )

            return AnomalyResponse(
                request_id=request_id,
                task_type="ANOMALY",
                model_name=used_model_name,
                model_version=used_model_version,
                generated_at=datetime.now(UTC),
                result_schema_version="1.0",
                result=result,
                warnings=[],
            )
        except (InsufficientDataError, ModelNotLoadedError, InferenceError):
            raise
        except Exception as exc:
            logger.error(f"Anomaly detection failed: {exc}", exc_info=True)
            raise InferenceError(str(exc), "statistical_baseline", request_id) from exc

    async def forecast(self, request: ForecastRequest) -> ForecastResponse:
        """Generate short-term forecast using Chronos-Bolt-Tiny with baseline comparison."""
        request_id = str(uuid.uuid4())
        selected_model_name = "chronos_bolt_tiny"
        selected_model_version = settings.chronos_model_id

        try:
            history = sorted(request.history, key=lambda p: p.measured_at)
            min_pts = settings.min_history_points_forecast
            if len(history) < min_pts:
                raise InsufficientDataError(
                    f"Need at least {min_pts} data points for forecasting",
                    required=min_pts,
                    available=len(history),
                    request_id=request_id,
                )

            horizon = request.horizon_minutes
            sampling = settings.default_sampling_interval_min
            warnings: list[WarningInfo] = []

            # 1. Always evaluate simple baselines on chronological tail holdout (REQ-AI-DATA-003)
            baseline_forecasts, best_baseline_name, baseline_metrics = select_best_baseline(
                history=history,
                horizon_minutes=horizon,
                sampling_interval_min=sampling,
            )

            requested = (request.model_name or "").strip().lower()
            forecasts: list[ForecastPoint] | None = None

            if requested == "persistence":
                forecasts = persistence_forecast(history, horizon, sampling)
                selected_model_name = "persistence"
                selected_model_version = "1.1.0"
            elif requested == "moving_average":
                forecasts = moving_average_forecast(
                    history, horizon, sampling_interval_min=sampling
                )
                selected_model_name = "moving_average"
                selected_model_version = "1.1.0"
            elif requested == "exponential_smoothing":
                forecasts = exponential_smoothing_forecast(
                    history,
                    horizon,
                    sampling_interval_min=sampling,
                )
                selected_model_name = "exponential_smoothing"
                selected_model_version = "1.1.0"
            elif requested == "arima":
                forecasts = arima_forecast(history, horizon, sampling_interval_min=sampling)
                selected_model_name = "arima"
                selected_model_version = "1.1.0"
            else:
                # Default: Pretrained Zero-Shot Foundation Model (Amazon Chronos-Bolt-Tiny)
                chronos_pipe = model_registry.get_chronos()
                if chronos_pipe is not None:
                    try:
                        forecasts = chronos_bolt_forecast(
                            pipeline=chronos_pipe,
                            history=history,
                            horizon_minutes=horizon,
                            sampling_interval_min=sampling,
                        )
                        selected_model_name = "chronos_bolt_tiny"
                        selected_model_version = settings.chronos_model_id

                        # Compute Chronos holdout metrics on the same split for fair comparison
                        holdout_len = min(
                            max(1, horizon // max(1, sampling)),
                            max(3, len(history) // 5),
                        )
                        if len(history) - holdout_len >= 10:
                            holdout_preds = chronos_bolt_forecast(
                                pipeline=chronos_pipe,
                                history=history[:-holdout_len],
                                horizon_minutes=holdout_len * sampling,
                                sampling_interval_min=sampling,
                            )
                            ch_metrics = evaluate_forecast_accuracy(
                                [p.value for p in history[-holdout_len:]],
                                [f.value for f in holdout_preds],
                            )
                            if ch_metrics:
                                baseline_metrics["chronos_bolt_tiny"] = ch_metrics
                    except Exception as exc:
                        logger.warning(f"Chronos-Bolt inference failed ({exc}), using baseline")

                if forecasts is None:
                    forecasts = baseline_forecasts
                    selected_model_name = best_baseline_name
                    selected_model_version = "1.1.0"
                    warnings.append(
                        WarningInfo(
                            code="CHRONOS_FALLBACK",
                            message=(
                                "Chronos-Bolt unavailable; fell back to "
                                f"'{best_baseline_name}' baseline"
                            ),
                        )
                    )

            comparison_payload: dict[str, Any] = {
                "selected_model": selected_model_name,
                "best_statistical_baseline": best_baseline_name,
                "holdout_metrics": baseline_metrics,
                "persistence_mae": baseline_metrics.get("persistence", {}).get("mae"),
                "moving_average_mae": baseline_metrics.get("moving_average", {}).get("mae"),
            }
            if "chronos_bolt_tiny" in baseline_metrics:
                comparison_payload["chronos_bolt_tiny_mae"] = baseline_metrics[
                    "chronos_bolt_tiny"
                ].get("mae")

            result = ForecastResult(
                metric=request.metric,
                horizon_minutes=horizon,
                forecasts=forecasts,
                input_window=[history[0].measured_at, history[-1].measured_at],
                baseline_comparison=comparison_payload,
            )

            return ForecastResponse(
                request_id=request_id,
                task_type="FORECAST",
                model_name=selected_model_name,
                model_version=selected_model_version,
                generated_at=datetime.now(UTC),
                result_schema_version="1.0",
                result=result,
                warnings=warnings,
            )
        except (InsufficientDataError, ModelNotLoadedError, InferenceError):
            raise
        except Exception as exc:
            logger.error(f"Forecast failed: {exc}", exc_info=True)
            raise InferenceError(str(exc), selected_model_name, request_id) from exc


timeseries_service = TimeseriesService()
