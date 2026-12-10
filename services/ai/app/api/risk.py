"""Risk evaluation endpoint."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.core.errors import InferenceError, ModelNotLoadedError
from app.core.logging import get_logger
from app.schemas.risk import RiskRequest, RiskResponse
from app.services.risk_service import risk_service

router = APIRouter()
logger = get_logger("risk")


@router.post("/evaluate", response_model=RiskResponse)
async def evaluate_risk(request: RiskRequest) -> RiskResponse:
    """Evaluate risk level and generate actionable, safety-constrained recommendations."""
    logger.info(f"Risk evaluation request: house_id={request.house_id}")
    try:
        return await risk_service.evaluate(request)
    except (ModelNotLoadedError, InferenceError):
        raise
    except Exception as exc:
        logger.error(f"Risk evaluation failed: {exc}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Internal risk evaluation error",
        ) from exc
