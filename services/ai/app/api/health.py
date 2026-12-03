"""Health endpoint for the AI service."""

from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    return {"status": "UP", "service": "smart-poultry-ai"}
