"""Time Series schemas - anomaly detection, forecasting."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import BaseAIResponse


class TelemetryPoint(BaseModel):
    """Single timestamped sensor reading."""

    model_config = ConfigDict(extra="forbid")

    measured_at: datetime = Field(..., description="ISO-8601 UTC timestamp")
    value: float = Field(..., description="Sensor reading value")
    quality: Literal["GOOD", "UNCERTAIN", "BAD"] | None = Field(default="GOOD")


class AnomalyRequest(BaseModel):
    """Request for anomaly detection on sensor time series."""

    model_config = ConfigDict(extra="forbid")

    house_id: str = Field(..., min_length=1, description="House identifier")
    series: list[TelemetryPoint] = Field(
        ...,
        min_length=10,
        description="Historical readings (min 10 points)",
    )
    metric: str = Field(..., min_length=1, description="Metric name: TEMPERATURE, HUMIDITY, etc.")
    model_name: str | None = Field(
        default=None,
        description="Specific model to use, otherwise auto-select",
    )
    sensitivity: float | None = Field(
        default=0.95,
        ge=0.5,
        le=0.999,
        description="Detection sensitivity",
    )


class AnomalyFlag(BaseModel):
    """Single anomaly detection result."""

    model_config = ConfigDict(extra="forbid")

    timestamp: datetime = Field(..., description="When anomaly was detected")
    value: float = Field(..., description="Observed value")
    expected_range: list[float] = Field(
        ...,
        min_length=2,
        max_length=2,
        description="[min_expected, max_expected]",
    )
    anomaly_score: float = Field(..., ge=0.0, le=1.0, description="Normalized anomaly score")
    severity: Literal["LOW", "MEDIUM", "HIGH"] = Field(..., description="Severity level")
    rule_triggered: str | None = Field(
        default=None,
        description="Rule or model name triggered",
    )


class AnomalyResult(BaseModel):
    """Structured anomaly detection result."""

    model_config = ConfigDict(extra="forbid")

    metric: str = Field(..., description="Analyzed metric")
    anomaly_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Overall anomaly score for the window",
    )
    flags: list[AnomalyFlag] = Field(
        default_factory=list,
        description="Individual anomaly flags",
    )
    evaluated_window: list[datetime] = Field(
        ...,
        min_length=2,
        description="[window_start, window_end]",
    )
    evidence: dict[str, Any] = Field(
        default_factory=dict,
        description="Supporting evidence: trends, stats, thresholds",
    )
    model_or_rule_version: str = Field(..., description="Version of model or rule set used")
    baseline_method: str = Field(
        ...,
        description="Method: 'statistical_zscore_iqr', 'chronos_residual_ensemble', etc.",
    )


class AnomalyResponse(BaseAIResponse):
    """Response for anomaly detection."""

    task_type: Literal["ANOMALY"] = "ANOMALY"
    result: AnomalyResult


class ForecastRequest(BaseModel):
    """Request for short-term forecasting."""

    model_config = ConfigDict(extra="forbid")

    house_id: str = Field(..., min_length=1, description="House identifier")
    metric: str = Field(..., min_length=1, description="Metric to forecast: TEMPERATURE, HUMIDITY")
    horizon_minutes: int = Field(
        default=10,
        ge=5,
        le=60,
        description="Forecast horizon (DEC-014: default 10 min)",
    )
    history: list[TelemetryPoint] = Field(
        ...,
        min_length=30,
        description="Historical readings (min 30 points, DEC-014: 60 min preferred)",
    )
    model_name: str | None = Field(default=None)


class ForecastPoint(BaseModel):
    """Single forecast point."""

    model_config = ConfigDict(extra="forbid")

    target_time: datetime = Field(..., description="Forecast target timestamp")
    horizon_seconds: int = Field(..., gt=0, description="Horizon from forecast creation")
    value: float = Field(..., description="Forecasted value")
    uncertainty: float | None = Field(
        default=None,
        ge=0.0,
        description="Prediction uncertainty half-width",
    )


class ForecastResult(BaseModel):
    """Structured forecast result."""

    model_config = ConfigDict(extra="forbid")

    metric: str
    horizon_minutes: int
    forecasts: list[ForecastPoint] = Field(..., min_length=1)
    input_window: list[datetime] = Field(
        ...,
        min_length=2,
        description="[history_start, history_end]",
    )
    baseline_comparison: dict[str, Any] | None = Field(
        default=None,
        description="MAE/RMSE vs persistence/MA baselines",
    )


class ForecastResponse(BaseAIResponse):
    """Response for forecasting."""

    task_type: Literal["FORECAST"] = "FORECAST"
    result: ForecastResult
