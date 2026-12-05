"""Persistence (naive) and Moving Average forecasting baselines."""

from typing import List, Optional
from datetime import datetime, timedelta
import numpy as np
import logging

from app.schemas.timeseries import TelemetryPoint, ForecastPoint
from app.core.logging import get_logger

logger = get_logger("forecasting")


def persistence_forecast(
    history: List[TelemetryPoint],
    horizon_minutes: int,
    sampling_interval_min: int = 1,
) -> List[ForecastPoint]:
    """
    Persistence forecast: next value = last observed value.

    Baseline for comparison - any model should beat this.
    """
    if not history:
        return []

    last_value = history[-1].value
    last_time = history[-1].measured_at

    forecasts = []
    for h in range(1, horizon_minutes + 1, sampling_interval_min):
        target_time = last_time + timedelta(minutes=h)
        forecasts.append(ForecastPoint(
            target_time=target_time,
            horizon_seconds=h * 60,
            value=last_value,
            uncertainty=None,  # Persistence has no uncertainty estimate
        ))

    return forecasts


def moving_average_forecast(
    history: List[TelemetryPoint],
    horizon_minutes: int,
    window: int = 10,
    sampling_interval_min: int = 1,
) -> List[ForecastPoint]:
    """
    Simple Moving Average forecast: next value = average of last N values.

    Better than persistence for noisy signals.
    """
    if len(history) < window:
        window = len(history)

    if window == 0:
        return []

    values = [p.value for p in history[-window:]]
    avg_value = np.mean(values)
    std_value = np.std(values) if len(values) > 1 else 0.0

    last_time = history[-1].measured_at

    forecasts = []
    for h in range(1, horizon_minutes + 1, sampling_interval_min):
        target_time = last_time + timedelta(minutes=h)
        forecasts.append(ForecastPoint(
            target_time=target_time,
            horizon_seconds=h * 60,
            value=float(avg_value),
            uncertainty=float(std_value * 2) if std_value > 0 else None,  # ~95% interval
        ))

    return forecasts


def exponential_smoothing_forecast(
    history: List[TelemetryPoint],
    horizon_minutes: int,
    alpha: float = 0.3,
    sampling_interval_min: int = 1,
) -> List[ForecastPoint]:
    """
    Simple Exponential Smoothing (SES) forecast.

    Adapts to trend better than MA.
    """
    if not history:
        return []

    values = np.array([p.value for p in history])
    last_time = history[-1].measured_at

    # Fit SES
    level = values[0]
    for v in values[1:]:
        level = alpha * v + (1 - alpha) * level

    # Estimate uncertainty from residuals
    fitted = np.zeros_like(values)
    fitted[0] = values[0]
    for i in range(1, len(values)):
        fitted[i] = alpha * values[i-1] + (1 - alpha) * fitted[i-1]
    residuals = values - fitted
    rmse = np.sqrt(np.mean(residuals**2))

    forecasts = []
    for h in range(1, horizon_minutes + 1, sampling_interval_min):
        target_time = last_time + timedelta(minutes=h)
        # Uncertainty grows with horizon
        uncertainty = rmse * np.sqrt(1 + (h / 60)) if rmse > 0 else None
        forecasts.append(ForecastPoint(
            target_time=target_time,
            horizon_seconds=h * 60,
            value=float(level),
            uncertainty=float(uncertainty) if uncertainty else None,
        ))

    return forecasts


def evaluate_forecast_accuracy(
    actual: List[float],
    predicted: List[float],
) -> dict:
    """Calculate MAE, RMSE, MAPE."""
    if len(actual) != len(predicted) or not actual:
        return {}

    actual = np.array(actual)
    predicted = np.array(predicted)

    mae = np.mean(np.abs(actual - predicted))
    rmse = np.sqrt(np.mean((actual - predicted)**2))
    mape = np.mean(np.abs((actual - predicted) / np.maximum(np.abs(actual), 1e-6))) * 100

    return {
        "mae": float(mae),
        "rmse": float(rmse),
        "mape": float(mape),
        "n_points": len(actual),
    }


def select_best_baseline(
    history: List[TelemetryPoint],
    horizon_minutes: int,
    sampling_interval_min: int = 1,
) -> tuple[List[ForecastPoint], str, dict]:
    """
    Evaluate all baselines on history and select the best one.

    Returns: (forecasts, method_name, metrics_dict)
    """
    if len(history) < 2:
        return persistence_forecast(history, horizon_minutes, sampling_interval_min), "persistence", {}

    # Split history for evaluation (last 20% for validation)
    split_idx = int(len(history) * 0.8)
    if split_idx < 5:
        split_idx = max(5, len(history) // 2)

    train = history[:split_idx]
    test = history[split_idx:]

    methods = {
        "persistence": lambda h: persistence_forecast(h, horizon_minutes, sampling_interval_min),
        "moving_average": lambda h: moving_average_forecast(h, horizon_minutes, window=min(10, len(h)//2), sampling_interval_min=sampling_interval_min),
        "exponential_smoothing": lambda h: exponential_smoothing_forecast(h, horizon_minutes, alpha=0.3, sampling_interval_min=sampling_interval_min),
    }

    best_method = "persistence"
    best_forecasts = None
    best_mae = float('inf')
    all_metrics = {}

    for name, method_func in methods.items():
        try:
            test_forecasts = method_func(train)
            if not test_forecasts or len(test_forecasts) != len(test):
                continue

            pred_values = [f.value for f in test_forecasts]
            actual_values = [p.value for p in test]
            metrics = evaluate_forecast_accuracy(actual_values, pred_values)
            all_metrics[name] = metrics

            if metrics and metrics.get('mae', float('inf')) < best_mae:
                best_mae = metrics['mae']
                best_method = name
                best_forecasts = method_func(history)
        except Exception as e:
            logger.warning(f"Baseline {name} failed: {e}")
            continue

    if best_forecasts is None:
        best_forecasts = persistence_forecast(history, horizon_minutes, sampling_interval_min)
        best_method = "persistence"

    return best_forecasts, best_method, all_metrics