"""Vision analysis endpoints."""

from fastapi import APIRouter, HTTPException
from app.schemas.vision import AnalyzeImageRequest, AnalyzeImageResponse
from app.services.vision_service import vision_service
from app.core.errors import ModelNotLoadedError, InferenceError, MediaProcessingError
from app.core.logging import get_logger

router = APIRouter()
logger = get_logger("vision")


@router.post("/detect", response_model=AnalyzeImageResponse)
async def analyze_image(request: AnalyzeImageRequest):
    """
    Analyze image/video for chicken detection and region distribution.

    Returns detections, per-frame stats, and region aggregation.
    """
    logger.info(f"Vision analysis request: job_id={request.job_id}")

    try:
        result = await vision_service.analyze(request)
        return result
    except ModelNotLoadedError:
        raise
    except MediaProcessingError:
        raise
    except InferenceError:
        raise
    except Exception as e:
        logger.error(f"Vision analysis failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Internal vision processing error")