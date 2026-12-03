"""FastAPI application entrypoint for the Smart Poultry AI service."""

import os

from fastapi import FastAPI

from app.api.health import router as health_router

app = FastAPI(
    title="Smart Poultry AI Service",
    version="0.1.0",
    description="Inference, forecasting and anomaly detection for the Smart Poultry system.",
)

app.include_router(health_router, prefix="/internal/v1")


def main() -> None:
    import uvicorn

    port = int(os.getenv("AI_SERVICE_PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=False)


if __name__ == "__main__":
    main()
