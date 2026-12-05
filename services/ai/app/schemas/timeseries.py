"""Time Series schemas - anomaly detection, forecasting."""

from datetime import datetime
from typing import List, Optional, Literal
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.common import BaseAIResponse


class TelemetryPoint(BaseModel):
    """Single timestamped sensor reading."""
    model_config = ConfigDict(extra="forbid")

    measured_at: datetime = Field(..., description="ISO-8601 UTC timestamp")
    value: float = Field(..., description="Sensor reading value")
    quality: Optional[Literal["GOOD", "UNCERTAIN", "BAD"]] = Field(default="GOOD")


class AnomalyRequest(BaseModel):
    """Request for anomaly detection on sensor time series."""
    model_config = ConfigDict(extra="forbid")

    house_id: str = Field(..., description="House identifier")
    series: List[TelemetryPoint] = Field(..., min_length=10, description="Historical readings (min 10 points)")
    metric: str = Field(..., description="Metric name: TEMPERATURE, HUMIDITY, AIR_QUALITY, etc.")
    model_name: Optional[str] = Field(default=None, description="Specific model to use, otherwise auto-select")
    sensitivity: Optional[float] = Field(default=0.95, ge=0.5, le=0.999, description="Detection sensitivity")


class AnomalyFlag(BaseModel):
    """Single anomaly detection result."""
    model_config = ConfigDict(extra="forbid")

    timestamp: datetime = Field(..., description="When anomaly was detected")
    value: float = Field(..., description="Observed value")
    expected_range: List[float] = Field(..., min_length=2, max_length=2, description="[min_expected, max_expected]")
    anomaly_score: float = Field(..., ge=0.0, le=1.0, description="Normalized anomaly score")
    severity: Literal["LOW", "MEDIUM", "HIGH"] = Field(..., description="Severity level")
    rule_triggered: Optional[str] = Field(None, description="Rule name if rule-based detection")


class AnomalyResponse(BaseAIResponse):
    """Response for anomaly detection."""
    task_type: Literal["ANOMALY"] = "ANOMALY"
    result: "AnomalyResult"


class AnomalyResult(BaseModel):
    """Structured anomaly detection result."""
    model_config = ConfigDict(extra="forbid")

    metric: str = Field(..., description="Analyzed metric")
    anomaly_score: float = Field(..., ge=0.0, le=1.0, description="Overall anomaly score for the window")
    flags: List[AnomalyFlag] = Field(default_factory=list, description="Individual anomaly flags")
    evaluated_window: List[datetime] = Field(..., min_length=2, description="[window_start, window_end]")
    evidence: dict = Field(default_factory=dict, description="Supporting evidence: trends, stats, thresholds")
    model_or_rule_version: str = Field(..., description="Version of model or rule set used")
    baseline_method: str = Field(..., description="Baseline method: 'statistical', 'isolation_forest', 'rule_based'")


class ForecastRequest(BaseModel):
    """Request for short-term forecasting."""
    model_config = ConfigDict(extra="forbid")

    house_id: str = Field(..., description="House identifier")
    metric: str = Field(..., description="Metric to forecast: TEMPERATURE, HUMIDITY")
    horizon_minutes: int = Field(default=10, ge=5, le=60, description="Forecast horizon (DEC-014: default 10 min)")
    history: List[TelemetryPoint] = Field(..., min_length=30, description="Historical readings (min 30 points, DEC-014: 60 min)")
    model_name: Optional[str] = Field(default=None)


class ForecastPoint(BaseModel):
    """Single forecast point."""
    model_config = ConfigDict(extra="forbid")

    target_time: datetime = Field(..., description="Forecast target timestamp")
    horizon_seconds: int = Field(..., gt=0, description="Horizon from forecast creation")
    value: float = Field(..., description="Forecasted value")
    uncertainty: Optional[float] = Field(None, ge=0.0, description="Prediction uncertainty (std dev or interval)")


class ForecastResponse(BaseAIResponse):
    """Response for forecasting."""
    task_type: Literal["FORECAST"] = "FORECAST"
    result: "ForecastResult"


class ForecastResult(BaseModel):
    """Structured forecast result."""
    model_config = ConfigDict(extra="forbid")

    metric: str
    horizon_minutes: int
    forecasts: List[ForecastPoint] = Field(..., min_length=1)
    input_window: List[datetime] = Field(..., min_length=2, description="[history_start, history_end]")
    baseline_comparison: Optional[dict] = Field(None, description="MAE/RMSE vs persistence/MA baselines")