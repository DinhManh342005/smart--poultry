"""Time series analysis endpoints - anomaly detection and forecasting."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.core.errors import InferenceError, InsufficientDataError, ModelNotLoadedError
from app.core.logging import get_logger
from app.schemas.timeseries import (
    AnomalyRequest,
    AnomalyResponse,
    ForecastRequest,
    ForecastResponse,
)
from app.services.timeseries_service import timeseries_service

router = APIRouter()
logger = get_logger("timeseries")


@router.post("/anomaly", response_model=AnomalyResponse)
async def detect_anomaly(request: AnomalyRequest) -> AnomalyResponse:
    """Detect anomalies in sensor time series data."""
    logger.info(f"Anomaly detection request: house_id={request.house_id}, metric={request.metric}")
    try:
        return await timeseries_service.detect_anomaly(request)
    except (InsufficientDataError, ModelNotLoadedError, InferenceError):
        raise
    except Exception as exc:
        logger.error(f"Anomaly detection failed: {exc}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Internal anomaly detection error",
        ) from exc


@router.post("/forecast", response_model=ForecastResponse)
async def forecast(request: ForecastRequest) -> ForecastResponse:
    """Forecast temperature/humidity for short-term horizon."""
    logger.info(
        f"Forecast request: house_id={request.house_id}, "
        f"metric={request.metric}, horizon={request.horizon_minutes}min"
    )
    try:
        return await timeseries_service.forecast(request)
    except (InsufficientDataError, ModelNotLoadedError, InferenceError):
        raise
    except Exception as exc:
        logger.error(f"Forecast failed: {exc}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Internal forecasting error",
        ) from exc
