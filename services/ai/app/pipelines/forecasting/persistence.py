"""Persistence (naive), Moving Average, and Exponential Smoothing forecasting baselines."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING

import numpy as np

from app.core.logging import get_logger
from app.schemas.timeseries import ForecastPoint, TelemetryPoint

if TYPE_CHECKING:
    from collections.abc import Callable

logger = get_logger("forecasting")


def persistence_forecast(
    history: list[TelemetryPoint],
    horizon_minutes: int,
    sampling_interval_min: int = 1,
) -> list[ForecastPoint]:
    """Persistence forecast: next value = last observed value."""
    if not history:
        return []

    step = max(1, sampling_interval_min)
    last_value = float(history[-1].value)
    last_time = history[-1].measured_at

    return [
        ForecastPoint(
            target_time=last_time + timedelta(minutes=h),
            horizon_seconds=h * 60,
            value=last_value,
            uncertainty=None,
        )
        for h in range(step, horizon_minutes + 1, step)
    ]


def moving_average_forecast(
    history: list[TelemetryPoint],
    horizon_minutes: int,
    window: int = 10,
    sampling_interval_min: int = 1,
) -> list[ForecastPoint]:
    """Simple Moving Average forecast: next value = average of last N values."""
    if not history:
        return []

    eff_window = min(max(1, window), len(history))
    values = [p.value for p in history[-eff_window:]]
    avg_value = float(np.mean(values))
    std_value = float(np.std(values)) if len(values) > 1 else 0.0
    uncertainty = std_value * 1.96 if std_value > 0 else None

    step = max(1, sampling_interval_min)
    last_time = history[-1].measured_at

    return [
        ForecastPoint(
            target_time=last_time + timedelta(minutes=h),
            horizon_seconds=h * 60,
            value=avg_value,
            uncertainty=uncertainty,
        )
        for h in range(step, horizon_minutes + 1, step)
    ]


def exponential_smoothing_forecast(
    history: list[TelemetryPoint],
    horizon_minutes: int,
    alpha: float = 0.3,
    sampling_interval_min: int = 1,
) -> list[ForecastPoint]:
    """Simple Exponential Smoothing (SES) forecast."""
    if not history:
        return []

    values = np.array([p.value for p in history], dtype=float)
    last_time = history[-1].measured_at

    level = float(values[0])
    fitted = np.zeros_like(values)
    fitted[0] = values[0]
    for idx in range(1, len(values)):
        fitted[idx] = alpha * values[idx - 1] + (1.0 - alpha) * fitted[idx - 1]
        level = alpha * float(values[idx]) + (1.0 - alpha) * level

    residuals = values - fitted
    rmse = float(np.sqrt(np.mean(residuals**2)))
    step = max(1, sampling_interval_min)

    forecasts: list[ForecastPoint] = []
    for h in range(step, horizon_minutes + 1, step):
        uncertainty = float(rmse * np.sqrt(1.0 + (h / 60.0))) if rmse > 0 else None
        forecasts.append(
            ForecastPoint(
                target_time=last_time + timedelta(minutes=h),
                horizon_seconds=h * 60,
                value=level,
                uncertainty=uncertainty,
            )
        )
    return forecasts


def evaluate_forecast_accuracy(
    actual: list[float],
    predicted: list[float],
) -> dict[str, float | int]:
    """Calculate MAE, RMSE, MAPE over aligned vectors."""
    n_eval = min(len(actual), len(predicted))
    if n_eval == 0:
        return {}

    act = np.array(actual[:n_eval], dtype=float)
    pred = np.array(predicted[:n_eval], dtype=float)

    mae = float(np.mean(np.abs(act - pred)))
    rmse = float(np.sqrt(np.mean((act - pred) ** 2)))
    mape = float(np.mean(np.abs((act - pred) / np.maximum(np.abs(act), 1e-6))) * 100.0)

    return {
        "mae": round(mae, 4),
        "rmse": round(rmse, 4),
        "mape": round(mape, 4),
        "n_points": n_eval,
    }


def select_best_baseline(
    history: list[TelemetryPoint],
    horizon_minutes: int,
    sampling_interval_min: int = 1,
) -> tuple[list[ForecastPoint], str, dict[str, dict[str, float | int]]]:
    """
    Evaluate statistical baselines chronologically on tail holdout and return the best one.

    Returns:
        (forecasts_on_full_history, best_method_name, per_method_holdout_metrics)
    """
    if len(history) < 6:
        return (
            persistence_forecast(history, horizon_minutes, sampling_interval_min),
            "persistence",
            {},
        )

    steps = max(1, horizon_minutes // max(1, sampling_interval_min))
    holdout_len = min(steps, max(3, len(history) // 5))
    train = history[:-holdout_len]
    test = history[-holdout_len:]
    eval_horizon = holdout_len * max(1, sampling_interval_min)

    methods: dict[str, Callable[[list[TelemetryPoint], int], list[ForecastPoint]]] = {
        "persistence": lambda h, hor: persistence_forecast(h, hor, sampling_interval_min),
        "moving_average": lambda h, hor: moving_average_forecast(
            h,
            hor,
            window=min(10, max(2, len(h) // 2)),
            sampling_interval_min=sampling_interval_min,
        ),
        "exponential_smoothing": lambda h, hor: exponential_smoothing_forecast(
            h,
            hor,
            alpha=0.3,
            sampling_interval_min=sampling_interval_min,
        ),
    }

    best_method = "persistence"
    best_forecasts: list[ForecastPoint] | None = None
    best_mae = float("inf")
    all_metrics: dict[str, dict[str, float | int]] = {}
    actual_values = [p.value for p in test]

    for name, method_fn in methods.items():
        try:
            holdout_preds = method_fn(train, eval_horizon)
            if not holdout_preds:
                continue
            metrics = evaluate_forecast_accuracy(
                actual_values,
                [f.value for f in holdout_preds],
            )
            if not metrics:
                continue
            all_metrics[name] = metrics
            mae_val = float(metrics.get("mae", float("inf")))
            if mae_val < best_mae:
                best_mae = mae_val
                best_method = name
                best_forecasts = method_fn(history, horizon_minutes)
        except Exception as exc:
            logger.warning(f"Baseline {name} evaluation failed: {exc}")

    if best_forecasts is None:
        best_forecasts = persistence_forecast(history, horizon_minutes, sampling_interval_min)
        best_method = "persistence"

    return best_forecasts, best_method, all_metrics
