"""Risk evaluation endpoint."""

from fastapi import APIRouter, HTTPException
from app.schemas.risk import RiskRequest, RiskResponse
from app.services.risk_service import risk_service
from app.core.errors import ModelNotLoadedError, InferenceError
from app.core.logging import get_logger

router = APIRouter()
logger = get_logger("risk")


@router.post("/evaluate", response_model=RiskResponse)
async def evaluate_risk(request: RiskRequest):
    """
    Evaluate risk level and generate recommendations.

    Aggregates sensor data, forecasts, and vision observations into risk level
    with evidence and actionable recommendations.
    """
    logger.info(f"Risk evaluation request: house_id={request.house_id}")

    try:
        result = await risk_service.evaluate(request)
        return result
    except ModelNotLoadedError:
        raise
    except InferenceError:
        raise
    except Exception as e:
        logger.error(f"Risk evaluation failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Internal risk evaluation error")