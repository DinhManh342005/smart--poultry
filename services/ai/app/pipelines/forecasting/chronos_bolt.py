"""Zero-shot time-series forecasting & residual anomaly detection via Amazon Chronos-Bolt."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING, Any

import numpy as np

from app.core.logging import get_logger
from app.schemas.timeseries import AnomalyFlag, ForecastPoint, TelemetryPoint

if TYPE_CHECKING:
    from datetime import datetime

logger = get_logger("chronos_bolt")

# Standard normal 90th percentile (for [q10, q90] half-width scaling)
_Z_80_INTERVAL = 1.2815515655446004


def chronos_bolt_forecast(
    pipeline: Any,
    history: list[TelemetryPoint],
    horizon_minutes: int,
    sampling_interval_min: int = 1,
) -> list[ForecastPoint]:
    """
    Generate multi-step zero-shot forecast with uncertainty using Chronos-Bolt.

    Uses native quantile levels [0.1, 0.5, 0.9] trained in Chronos-Bolt:
    - median (0.5) as point forecast
    - half-width (q90 - q10) / 2 as uncertainty estimate
    """
    if not history:
        return []
    if pipeline is None:
        msg = "Chronos-Bolt pipeline is not loaded"
        raise ValueError(msg)

    import torch

    steps = max(1, horizon_minutes // max(1, sampling_interval_min))
    values = [p.value for p in history if p.quality != "BAD"]
    if len(values) < 5:
        values = [p.value for p in history]

    context = torch.tensor(values, dtype=torch.float32)
    quantiles, _ = pipeline.predict_quantiles(
        context,
        prediction_length=steps,
        quantile_levels=[0.1, 0.5, 0.9],
    )
    # quantiles shape: [1, steps, 3]
    q_np = quantiles[0].detach().cpu().numpy()
    last_time: datetime = history[-1].measured_at

    forecasts: list[ForecastPoint] = []
    for step_idx in range(steps):
        q10, q50, q90 = (
            float(q_np[step_idx, 0]),
            float(q_np[step_idx, 1]),
            float(q_np[step_idx, 2]),
        )
        horizon_min = (step_idx + 1) * sampling_interval_min
        half_width = max(0.0, (q90 - q10) / 2.0)
        forecasts.append(
            ForecastPoint(
                target_time=last_time + timedelta(minutes=horizon_min),
                horizon_seconds=horizon_min * 60,
                value=q50,
                uncertainty=half_width,
            )
        )

    return forecasts


def detect_anomaly_chronos_residual(
    pipeline: Any,
    series: list[TelemetryPoint],
    sensitivity: float = 0.95,
) -> tuple[float, list[AnomalyFlag], dict[str, Any]]:
    """
    Detect anomalies on recent readings by comparing observations against Chronos-Bolt bounds.

    Splits series into context window + recent evaluation tail, runs a single zero-shot
    forward pass, and flags readings outside the sensitivity-scaled predictive interval.
    """
    if pipeline is None or len(series) < 20:
        return 0.0, [], {"available": False}

    import torch
    from scipy import stats

    eval_len = min(15, max(5, len(series) // 5))
    context_points = series[:-eval_len]
    eval_points = series[-eval_len:]

    context_vals = [p.value for p in context_points if p.quality != "BAD"]
    if len(context_vals) < 12:
        return 0.0, [], {"available": False, "reason": "insufficient_clean_context"}

    context_tensor = torch.tensor(context_vals, dtype=torch.float32)
    quantiles, _ = pipeline.predict_quantiles(
        context_tensor,
        prediction_length=eval_len,
        quantile_levels=[0.1, 0.5, 0.9],
    )
    q_np = quantiles[0].detach().cpu().numpy()

    z_target = float(stats.norm.ppf((1.0 + sensitivity) / 2.0))
    scale_factor = max(1.35, (z_target / _Z_80_INTERVAL) * 1.25)
    context_std = max(float(np.std(context_vals)), 0.25)

    flags: list[AnomalyFlag] = []
    scores: list[float] = []

    for idx, point in enumerate(eval_points):
        q10, q50, q90 = float(q_np[idx, 0]), float(q_np[idx, 1]), float(q_np[idx, 2])
        half_width = max((q90 - q10) / 2.0, 0.5 * context_std) * scale_factor
        lower = q50 - half_width
        upper = q50 + half_width

        if point.value < lower or point.value > upper:
            deviation = (lower - point.value) if point.value < lower else (point.value - upper)
            norm_score = float(min(1.0, max(0.15, deviation / max(half_width * 2.0, 1e-6) + 0.35)))
            severity = "HIGH" if norm_score > 0.7 else "MEDIUM" if norm_score > 0.4 else "LOW"
            scores.append(norm_score)
            flags.append(
                AnomalyFlag(
                    timestamp=point.measured_at,
                    value=point.value,
                    expected_range=[round(lower, 4), round(upper, 4)],
                    anomaly_score=norm_score,
                    severity=severity,
                    rule_triggered="chronos_forecast_residual",
                )
            )

    max_score = max(scores) if scores else 0.0
    evidence: dict[str, Any] = {
        "available": True,
        "method": "chronos_forecast_residual",
        "context_points": len(context_vals),
        "evaluated_tail_points": eval_len,
        "flagged_count": len(flags),
        "max_residual_score": max_score,
    }
    return max_score, flags, evidence
