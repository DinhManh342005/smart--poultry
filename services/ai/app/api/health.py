"""Health, readiness, and liveness check endpoints."""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict

router = APIRouter()


class HealthResponse(BaseModel):
    """Health response contract for `/internal/v1/health`."""

    model_config = ConfigDict(extra="forbid")

    status: str
    service: str
    version: str
    models_loaded: dict[str, bool]


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Health check - verifies service and model pipeline availability."""
    from app.services.model_registry import model_registry

    models_status = model_registry.get_status()
    return HealthResponse(
        status="UP" if all(models_status.values()) else "DEGRADED",
        service="ai-service",
        version="0.1.0",
        models_loaded=models_status,
    )


@router.get("/health/ready")
async def readiness_check() -> dict[str, object]:
    """Readiness probe - service ready to accept inference traffic."""
    from app.services.model_registry import model_registry

    models_status = model_registry.get_status()
    return {
        "ready": all(models_status.values()),
        "models": models_status,
        "instantiated": model_registry.get_loaded_flags(),
    }


@router.get("/health/live")
async def liveness_check() -> dict[str, bool]:
    """Liveness probe - process is alive."""
    return {"alive": True}
