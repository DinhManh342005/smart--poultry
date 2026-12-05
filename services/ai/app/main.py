"""AI Service FastAPI application."""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.api import health, vision, timeseries, risk
from app.core.config import settings
from app.core.errors import (
    AppError,
    ValidationError,
    ModelNotLoadedError,
    InferenceError,
    UpstreamUnavailableError,
    MediaProcessingError,
    InsufficientDataError,
)
from app.core.logging import setup_logging, get_logger

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan - startup/shutdown."""
    setup_logging()
    logger.info("AI Service starting up", extra={"port": settings.service_port})

    # Lazy model loading - models loaded on first use via registry
    # Pre-warm if needed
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

# CORS for Backend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request ID middleware
@app.middleware("http")
async def add_request_id(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID", "unknown")
    # Use request_id in logging via extra
    logger.info(f"{request.method} {request.url.path}", extra={"request_id": request_id})
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response


# Exception handlers
@app.exception_handler(ValidationError)
async def validation_error_handler(request: Request, exc: ValidationError):
    return JSONResponse(
        status_code=400,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


@app.exception_handler(ModelNotLoadedError)
async def model_not_loaded_handler(request: Request, exc: ModelNotLoadedError):
    return JSONResponse(
        status_code=503,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


@app.exception_handler(InferenceError)
async def inference_error_handler(request: Request, exc: InferenceError):
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


@app.exception_handler(UpstreamUnavailableError)
async def upstream_unavailable_handler(request: Request, exc: UpstreamUnavailableError):
    return JSONResponse(
        status_code=503,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


@app.exception_handler(MediaProcessingError)
async def media_processing_error_handler(request: Request, exc: MediaProcessingError):
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


@app.exception_handler(InsufficientDataError)
async def insufficient_data_handler(request: Request, exc: InsufficientDataError):
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error_code": exc.code,
            "message": exc.message,
            "details": exc.details,
            "request_id": exc.request_id,
        },
    )


# Mount routers
app.include_router(health.router, prefix="/internal/v1", tags=["health"])
app.include_router(vision.router, prefix="/internal/v1/vision", tags=["vision"])
app.include_router(timeseries.router, prefix="/internal/v1/timeseries", tags=["timeseries"])
app.include_router(risk.router, prefix="/internal/v1/risk", tags=["risk"])


@app.get("/")
async def root():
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