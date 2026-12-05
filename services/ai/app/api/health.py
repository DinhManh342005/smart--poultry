"""Health check endpoint."""

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict


router = APIRouter()


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str
    service: str
    version: str
    models_loaded: dict


@router.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check - verifies service and model availability."""
    from app.services.model_registry import model_registry

    models_status = model_registry.get_status()

    return HealthResponse(
        status="healthy" if all(models_status.values()) else "degraded",
        service="ai-service",
        version="0.1.0",
        models_loaded=models_status,
    )


@router.get("/health/ready")
async def readiness_check():
    """Readiness probe - service ready to accept traffic."""
    from app.services.model_registry import model_registry

    models_status = model_registry.get_status()
    ready = all(models_status.values())

    return {
        "ready": ready,
        "models": models_status,
    }


@router.get("/health/live")
async def liveness_check():
    """Liveness probe - service is alive."""
    return {"alive": True}