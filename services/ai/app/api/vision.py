"""Vision analysis endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.core.errors import InferenceError, MediaProcessingError, ModelNotLoadedError
from app.core.logging import get_logger
from app.schemas.vision import AnalyzeImageRequest, AnalyzeImageResponse
from app.services.vision_service import vision_service

router = APIRouter()
logger = get_logger("vision")


@router.post("/detect", response_model=AnalyzeImageResponse)
async def analyze_image(request: AnalyzeImageRequest) -> AnalyzeImageResponse:
    """Analyze image/video for chicken detection, region distribution, and piling clusters."""
    logger.info(f"Vision analysis request: job_id={request.job_id}")
    try:
        return await vision_service.analyze(request)
    except (ModelNotLoadedError, MediaProcessingError, InferenceError):
        raise
    except Exception as exc:
        logger.error(f"Vision analysis failed: {exc}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Internal vision processing error",
        ) from exc
