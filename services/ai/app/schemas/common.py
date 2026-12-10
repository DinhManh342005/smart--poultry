"""Common AI Service schemas - base response, model info, warnings."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ModelInfo(BaseModel):
    """Model identification and versioning."""

    model_config = ConfigDict(extra="forbid")

    model_name: str = Field(
        ...,
        description="Model identifier, e.g., 'chicksense_yolov8n', 'chronos_bolt_tiny'",
    )
    model_version: str = Field(
        ...,
        description="Model version/hash, e.g., '1.0.0', 'amazon/chronos-bolt-tiny'",
    )
    model_type: str = Field(
        ...,
        description="Model category: detection, anomaly, forecasting, risk",
    )


class WarningInfo(BaseModel):
    """Structured warning/limitation."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(
        ...,
        description="Warning code, e.g., 'LOW_CONFIDENCE', 'FALLBACK_THRESHOLDS_USED'",
    )
    message: str = Field(..., description="Human-readable description")
    details: dict[str, Any] | None = Field(default=None, description="Additional context")


class BaseAIResponse(BaseModel):
    """Base response envelope for all AI Service endpoints."""

    model_config = ConfigDict(extra="forbid")

    request_id: str = Field(..., description="Unique request/job ID for traceability")
    task_type: str = Field(
        ...,
        description="Task identifier: DETECTION, ANOMALY, FORECAST, RISK",
    )
    model_name: str = Field(..., description="Model name used for inference")
    model_version: str = Field(..., description="Model version used")
    generated_at: datetime = Field(..., description="ISO-8601 UTC timestamp of generation")
    result_schema_version: str = Field(
        default="1.0",
        description="Schema version of result structure",
    )
    warnings: list[WarningInfo] = Field(
        default_factory=list,
        description="Structured warnings/limitations",
    )


class ErrorResponse(BaseModel):
    """Standard error response."""

    model_config = ConfigDict(extra="forbid")

    success: bool = False
    error_code: str = Field(
        ...,
        description="Error code: VALIDATION_ERROR, MODEL_NOT_LOADED, INFERENCE_ERROR",
    )
    message: str = Field(..., description="Human-readable error message")
    details: dict[str, Any] | None = Field(default=None, description="Additional error context")
    request_id: str | None = Field(default=None, description="Request ID if available")
