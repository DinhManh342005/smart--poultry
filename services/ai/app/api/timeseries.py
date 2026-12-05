"""Time series analysis endpoints - anomaly detection and forecasting."""

from fastapi import APIRouter, HTTPException
from app.schemas.timeseries import (
    AnomalyRequest, AnomalyResponse,
    ForecastRequest, ForecastResponse
)
from app.services.timeseries_service import timeseries_service
from app.core.errors import ModelNotLoadedError, InferenceError, InsufficientDataError
from app.core.logging import get_logger

router = APIRouter()
logger = get_logger("timeseries")


@router.post("/anomaly", response_model=AnomalyResponse)
async def detect_anomaly(request: AnomalyRequest):
    """
    Detect anomalies in sensor time series data.

    Returns anomaly score, flags, and evidence for the evaluated window.
    """
    logger.info(f"Anomaly detection request: house_id={request.house_id}, metric={request.metric}")

    try:
        result = await timeseries_service.detect_anomaly(request)
        return result
    except InsufficientDataError:
        raise
    except ModelNotLoadedError:
        raise
    except InferenceError:
        raise
    except Exception as e:
        logger.error(f"Anomaly detection failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Internal anomaly detection error")


@router.post("/forecast", response_model=ForecastResponse)
async def forecast(request: ForecastRequest):
    """
    Forecast temperature/humidity for short-term horizon.

    Returns forecast points with uncertainty and baseline comparison.
    """
    logger.info(f"Forecast request: house_id={request.house_id}, metric={request.metric}, horizon={request.horizon_minutes}min")

    try:
        result = await timeseries_service.forecast(request)
        return result
    except InsufficientDataError:
        raise
    except ModelNotLoadedError:
        raise
    except InferenceError:
        raise
    except Exception as e:
        logger.error(f"Forecast failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Internal forecasting error")