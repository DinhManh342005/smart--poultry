"""Time series analysis service - orchestrates anomaly detection and forecasting."""

from datetime import datetime
from typing import List
import uuid
import logging

from app.schemas.timeseries import (
    AnomalyRequest, AnomalyResponse, AnomalyResult,
    ForecastRequest, ForecastResponse, ForecastResult, TelemetryPoint
)
from app.schemas.common import BaseAIResponse, WarningInfo
from app.pipelines.anomaly.rule_baseline import (
    detect_anomaly_statistical,
    detect_anomaly_rate_of_change,
    detect_missing_stale_data,
)
from app.pipelines.anomaly.statistical import detect_anomaly_isolation_forest
from app.pipelines.forecasting.persistence import (
    persistence_forecast, moving_average_forecast, exponential_smoothing_forecast, select_best_baseline
)
from app.pipelines.forecasting.moving_average import arima_forecast
from app.services.model_registry import model_registry
from app.core.errors import ModelNotLoadedError, InferenceError, InsufficientDataError
from app.core.logging import get_logger

logger = get_logger("timeseries_service")


class TimeseriesService:
    """Orchestrates time series analysis pipelines."""

    async def detect_anomaly(self, request: AnomalyRequest) -> AnomalyResponse:
        """Detect anomalies in sensor time series."""
        request_id = str(uuid.uuid4())

        try:
            series = request.series
            min_points = request.min_history_points if hasattr(request, 'min_history_points') else 10
            if len(series) < min_points:
                raise InsufficientDataError(
                    f"Need at least {min_points} data points for anomaly detection",
                    required=min_points,
                    available=len(series),
                    request_id=request_id,
                )

            # Use statistical baseline as primary (fast, interpretable)
            overall_score, flags, evidence = detect_anomaly_statistical(
                series=series,
                sensitivity=request.sensitivity or 0.95,
            )

            # Add rate-of-change detection for temperature
            if request.metric == "TEMPERATURE":
                roc_flags = detect_anomaly_rate_of_change(series, max_rate_per_minute=2.0)
                flags.extend(roc_flags)
                if roc_flags:
                    evidence["rate_of_change_alerts"] = len(roc_flags)

            # Add missing/stale data detection
            missing_flags = detect_missing_stale_data(series)
            flags.extend(missing_flags)
            if missing_flags:
                evidence["data_quality_alerts"] = len(missing_flags)

            # Try Isolation Forest if enough data
            if len(series) >= 20:
                try:
                    if_score, if_flags, if_evidence = detect_anomaly_isolation_forest(series)
                    # Merge - prefer statistical for interpretability, IF for confirmation
                    if if_flags:
                        evidence["isolation_forest"] = if_evidence
                        # Only add IF flags that agree with statistical
                        for f in if_flags:
                            # Check if statistical also flagged nearby
                            pass  # Simplified
                except Exception as e:
                    logger.warning(f"Isolation Forest failed: {e}")

            # Overall score is max of all methods
            all_scores = [f.anomaly_score for f in flags]
            final_score = max(all_scores) if all_scores else overall_score

            result = AnomalyResult(
                metric=request.metric,
                anomaly_score=final_score,
                flags=flags,
                evaluated_window=[series[0].measured_at, series[-1].measured_at],
                evidence=evidence,
                model_or_rule_version="statistical_v1",
                baseline_method="statistical_zscore_iqr",
            )

            return AnomalyResponse(
                request_id=request_id,
                task_type="ANOMALY",
                model_name="statistical_baseline",
                model_version="1.0.0",
                generated_at=datetime.utcnow(),
                result_schema_version="1.0",
                result=result,
                warnings=[],
            )

        except (InsufficientDataError, ModelNotLoadedError, InferenceError):
            raise
        except Exception as e:
            logger.error(f"Anomaly detection failed: {e}", exc_info=True)
            raise InferenceError(str(e), "statistical_baseline", request_id)

    async def forecast(self, request: ForecastRequest) -> ForecastResponse:
        """Generate short-term forecast for temperature/humidity."""
        request_id = str(uuid.uuid4())

        try:
            history = request.history
            if len(history) < 30:
                raise InsufficientDataError(
                    f"Need at least 30 data points for forecasting",
                    required=30,
                    available=len(history),
                    request_id=request_id,
                )

            horizon = request.horizon_minutes
            sampling = 1  # 1-minute intervals

            # Select best baseline model
            best_model = select_best_baseline(history, horizon)

            if best_model == "persistence":
                forecasts = persistence_forecast(history, horizon, sampling)
                model_name = "persistence"
            elif best_model == "exponential_smoothing":
                forecasts = exponential_smoothing_forecast(history, horizon, sampling_interval_min=sampling)
                model_name = "exponential_smoothing"
            else:
                forecasts = moving_average_forecast(history, horizon, sampling_interval_min=sampling)
                model_name = "moving_average"

            # Try ARIMA if available and enough data
            if len(history) >= 50:
                try:
                    arima_forecasts = arima_forecast(history, horizon, sampling_interval_min=sampling)
                    # Could ensemble or compare - for now use baseline
                    pass
                except Exception as e:
                    logger.warning(f"ARIMA failed: {e}")

            # Baseline comparison
            baseline_persist = persistence_forecast(history, horizon, sampling)
            baseline_ma = moving_average_forecast(history, horizon, sampling)

            result = ForecastResult(
                metric=request.metric,
                horizon_minutes=horizon,
                forecasts=forecasts,
                input_window=[history[0].measured_at, history[-1].measured_at],
                baseline_comparison={
                    "persistence_mae": "computed_at_eval",
                    "moving_average_mae": "computed_at_eval",
                    "selected_model": best_model,
                },
            )

            return ForecastResponse(
                request_id=request_id,
                task_type="FORECAST",
                model_name=model_name,
                model_version="1.0.0",
                generated_at=datetime.utcnow(),
                result_schema_version="1.0",
                result=result,
                warnings=[],
            )

        except (InsufficientDataError, ModelNotLoadedError, InferenceError):
            raise
        except Exception as e:
            logger.error(f"Forecast failed: {e}", exc_info=True)
            raise InferenceError(str(e), model_name, request_id)


timeseries_service = TimeseriesService()