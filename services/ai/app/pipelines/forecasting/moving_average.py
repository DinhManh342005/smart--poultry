"""Statistical ARIMA forecasting wrapper (optional benchmark comparison)."""

from __future__ import annotations

from datetime import timedelta

import numpy as np

from app.core.logging import get_logger
from app.pipelines.forecasting.persistence import moving_average_forecast
from app.schemas.timeseries import ForecastPoint, TelemetryPoint

logger = get_logger("forecasting_arima")


def arima_forecast(
    history: list[TelemetryPoint],
    horizon_minutes: int,
    order: tuple[int, int, int] = (1, 1, 1),
    sampling_interval_min: int = 1,
) -> list[ForecastPoint]:
    """ARIMA forecast using statsmodels, falling back cleanly to moving average."""
    try:
        from statsmodels.tsa.arima.model import ARIMA
    except ImportError:
        logger.warning("statsmodels not installed, falling back to moving average")
        return moving_average_forecast(
            history,
            horizon_minutes,
            sampling_interval_min=sampling_interval_min,
        )

    if len(history) < 30:
        return moving_average_forecast(
            history,
            horizon_minutes,
            sampling_interval_min=sampling_interval_min,
        )

    values = np.array([p.value for p in history], dtype=float)
    steps = max(1, horizon_minutes // max(1, sampling_interval_min))

    try:
        model = ARIMA(values, order=order)
        fitted = model.fit()
        fc_res = fitted.get_forecast(steps=steps)
        pred_mean = np.asarray(fc_res.predicted_mean, dtype=float)
        conf_int = np.asarray(fc_res.conf_int(alpha=0.05), dtype=float)

        last_time = history[-1].measured_at
        forecasts: list[ForecastPoint] = []
        for idx in range(steps):
            h = (idx + 1) * sampling_interval_min
            lower, upper = float(conf_int[idx, 0]), float(conf_int[idx, 1])
            uncertainty = (upper - lower) / 2.0 if upper > lower else None
            forecasts.append(
                ForecastPoint(
                    target_time=last_time + timedelta(minutes=h),
                    horizon_seconds=h * 60,
                    value=float(pred_mean[idx]),
                    uncertainty=uncertainty,
                )
            )
        return forecasts
    except Exception as exc:
        logger.warning(f"ARIMA fit failed ({exc}), falling back to moving average")
        return moving_average_forecast(
            history,
            horizon_minutes,
            sampling_interval_min=sampling_interval_min,
        )
