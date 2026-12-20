"""AI Service FastAPI application."""

from __future__ import annotations

import hmac
from contextlib import asynccontextmanager
from typing import TYPE_CHECKING, Any

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import health, risk, timeseries, vision
from app.core.config import settings
from app.core.errors import (
    AppError,
    InferenceError,
    InsufficientDataError,
    MediaProcessingError,
    ModelNotLoadedError,
    UpstreamUnavailableError,
    ValidationError,
)
from app.core.logging import get_logger, setup_logging

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Awaitable, Callable

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Application lifespan - startup/shutdown."""
    setup_logging()
    logger.info("AI Service starting up", extra={"port": settings.service_port})
    yield
    logger.info("AI Service shutting down")


app = FastAPI(
    title="Smart Poultry AI Service",
    version="0.1.0",
    description="Computer vision, time-series analysis, and risk evaluation for poultry farming",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


_PUBLIC_HEALTH_PATHS = {
    "/internal/v1/health",
    "/internal/v1/health/ready",
    "/internal/v1/health/live",
}


@app.middleware("http")
async def verify_internal_token(
    request: Request,
    call_next: Callable[[Request], Awaitable[Response]],
) -> Response:
    """Enforce `X-AI-Internal-Token` on `/internal/v1/*` (except health probes) when configured."""
    expected = settings.ai_internal_token.strip()
    path = request.url.path
    if expected and path.startswith("/internal/v1/") and path not in _PUBLIC_HEALTH_PATHS:
        provided = request.headers.get("X-AI-Internal-Token", "").strip()
        if not provided or not hmac.compare_digest(provided, expected):
            request_id = request.headers.get("X-Request-ID", "unknown")
            return JSONResponse(
                status_code=401,
                content={
                    "success": False,
                    "error_code": "UNAUTHORIZED",
                    "message": "Invalid or missing X-AI-Internal-Token",
                    "details": {},
                    "request_id": request_id,
                },
            )
    return await call_next(request)


@app.middleware("http")
async def add_request_id(
    request: Request,
    call_next: Callable[[Request], Awaitable[Response]],
) -> Response:
    """Propagate `X-Request-ID` header for distributed tracing."""
    request_id = request.headers.get("X-Request-ID", "unknown")
    logger.info(f"{request.method} {request.url.path}", extra={"request_id": request_id})
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response


def _error_response(status_code: int, exc: AppError) -> JSONResponse:
    """Build standard JSON error envelope."""
    return JSONResponse(
        status_code=status_code,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


@app.exception_handler(ValidationError)
async def validation_error_handler(_request: Request, exc: ValidationError) -> JSONResponse:
    """Handle domain validation error."""
    return _error_response(400, exc)


@app.exception_handler(ModelNotLoadedError)
async def model_not_loaded_handler(_request: Request, exc: ModelNotLoadedError) -> JSONResponse:
    """Handle model unavailable error."""
    return _error_response(503, exc)


@app.exception_handler(InferenceError)
async def inference_error_handler(_request: Request, exc: InferenceError) -> JSONResponse:
    """Handle model inference error."""
    return _error_response(500, exc)


@app.exception_handler(UpstreamUnavailableError)
async def upstream_unavailable_handler(
    _request: Request,
    exc: UpstreamUnavailableError,
) -> JSONResponse:
    """Handle upstream unavailable error."""
    return _error_response(503, exc)


@app.exception_handler(MediaProcessingError)
async def media_processing_error_handler(
    _request: Request,
    exc: MediaProcessingError,
) -> JSONResponse:
    """Handle image/video decode or bound error."""
    return _error_response(422, exc)


@app.exception_handler(InsufficientDataError)
async def insufficient_data_handler(
    _request: Request,
    exc: InsufficientDataError,
) -> JSONResponse:
    """Handle insufficient time-series history error."""
    return _error_response(422, exc)


@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    """Handle generic application error."""
    return _error_response(500, exc)


app.include_router(health.router, prefix="/internal/v1", tags=["health"])
app.include_router(vision.router, prefix="/internal/v1/vision", tags=["vision"])
app.include_router(timeseries.router, prefix="/internal/v1/timeseries", tags=["timeseries"])
app.include_router(risk.router, prefix="/internal/v1/risk", tags=["risk"])


@app.get("/")
async def root() -> dict[str, Any]:
    """Service summary metadata."""
    return {
        "service": "Smart Poultry AI Service",
        "version": "0.1.0",
        "status": "running",
        "endpoints": {
            "health": "/internal/v1/health",
            "vision": "/internal/v1/vision/detect",
            "anomaly": "/internal/v1/timeseries/anomaly",
            "forecast": "/internal/v1/timeseries/forecast",
            "risk": "/internal/v1/risk/evaluate",
        },
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=settings.service_port)
