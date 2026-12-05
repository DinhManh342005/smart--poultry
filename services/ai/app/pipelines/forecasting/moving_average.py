"""Advanced forecasting models - ARIMA, Prophet wrappers (optional)."""

from typing import List, Optional
from datetime import datetime, timedelta
import numpy as np
import logging

from app.schemas.timeseries import TelemetryPoint, ForecastPoint
from app.core.logging import get_logger

logger = get_logger("forecasting_advanced")


def arima_forecast(
    history: List[TelemetryPoint],
    horizon_minutes: int,
    order: tuple = (1, 1, 1),
    sampling_interval_min: int = 1,
) -> List[ForecastPoint]:
    """
    ARIMA forecast using statsmodels.

    Requires: pip install statsmodels
    """
    try:
        from statsmodels.tsa.arima.model import ARIMA
    except ImportError:
        logger.warning("statsmodels not available, using moving average baseline")
        from app.pipelines.forecasting.persistence import moving_average_forecast
        return moving_average_forecast(history, horizon_minutes)

    if len(history) < 30:
        logger.warning("Insufficient data for ARIMA, using baseline")
        from app.pipelines.forecasting.persistence import moving_average_forecast
        return moving_average_forecast(history, horizon_minutes)

    values = np.array([p.value for p in history])

    try:
        model = ARIMA(values, order=order)
        fitted = model.fit()

        forecast_result = fitted.forecast(steps=horizon_minutes // sampling_interval_min)
        forecast_values = forecast_result.predicted_mean
        conf_int = forecast_result.conf_int(alpha=0.05)  # 95% CI

        last_time = history[-1].measured_at
        forecasts = []

        for i, (val, (lower, upper)) in enumerate(zip(forecast_values, conf_int)):
            h = (i + 1) * sampling_interval_min
            target_time = last_time + timedelta(minutes=h)
            uncertainty = float((upper - lower) / 2) if upper > lower else None
            forecasts.append(ForecastPoint(
                target_time=target_time,
                horizon_seconds=h * 60,
                value=float(val),
                uncertainty=uncertainty,
            ))

        return forecasts

    except Exception as e:
        logger.error(f"ARIMA forecast failed: {e}")
        from app.pipelines.forecasting.persistence import moving_average_forecast
        return moving_average_forecast(history, horizon_minutes)


def select_best_baseline(
    history: List[TelemetryPoint],
    horizon_minutes: int,
    test_size: int = 10,
) -> str:
    """
    Select best baseline model using rolling validation.

    Returns: 'persistence', 'moving_average', 'exponential_smoothing'
    """
    from app.pipelines.forecasting.persistence import (
        persistence_forecast, moving_average_forecast, exponential_smoothing_forecast, evaluate_forecast_accuracy
    )

    if len(history) < test_size + 20:
        return "moving_average"

    # Split
    train = history[:-test_size]
    test = history[-test_size:]
    test_values = [p.value for p in test]

    models = {
        "persistence": lambda h: persistence_forecast(h, horizon_minutes),
        "moving_average": lambda h: moving_average_forecast(h, horizon_minutes),
        "exponential_smoothing": lambda h: exponential_smoothing_forecast(h, horizon_minutes),
    }

    best_model = "moving_average"
    best_rmse = float('inf')

    for name, model_fn in models.items():
        try:
            preds = model_fn(train)
            pred_values = [p.value for p in preds[:len(test_values)]]
            metrics = evaluate_forecast_accuracy(test_values, pred_values)
            if metrics.get('rmse', float('inf')) < best_rmse:
                best_rmse = metrics['rmse']
                best_model = name
        except Exception:
            continue

    return best_model