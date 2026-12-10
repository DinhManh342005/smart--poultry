"""Risk evaluation and recommendation schemas."""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import BaseAIResponse


class SensorValue(BaseModel):
    """Current sensor reading for risk evaluation."""

    model_config = ConfigDict(extra="forbid")

    metric: str = Field(..., description="Metric name: TEMPERATURE, HUMIDITY, AIR_QUALITY")
    value: float = Field(..., description="Current value")
    unit: str = Field(..., description="Unit: Cel, %, ppm")
    measured_at: datetime = Field(..., description="Reading timestamp")
    quality: Literal["GOOD", "UNCERTAIN", "BAD"] = Field(default="GOOD")
    threshold_config: dict[str, float] | None = Field(
        default=None,
        description="House-specific thresholds (DEC-016)",
    )


class ForecastSummary(BaseModel):
    """Forecast summary for risk evaluation."""

    model_config = ConfigDict(extra="forbid")

    metric: str
    horizon_minutes: int
    predicted_value: float
    trend: Literal["RISING", "FALLING", "STABLE"]
    confidence: float = Field(..., ge=0.0, le=1.0)
    predicted_time: datetime | None = Field(default=None, description="Target forecast timestamp")


class RegionObservation(BaseModel):
    """Region distribution observation from vision."""

    model_config = ConfigDict(extra="forbid")

    region_id: str
    region_name: str
    chicken_count: int = Field(..., ge=0)
    density_ratio: float = Field(..., ge=0.0, le=1.0)
    distribution_uniformity: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="0=clustered, 1=uniform",
    )
    observed_at: datetime | None = Field(default=None, description="Observation timestamp")


class EvidenceItem(BaseModel):
    """Single piece of evidence for risk/recommendation."""

    model_config = ConfigDict(extra="forbid")

    source: Literal["SENSOR", "FORECAST", "VISION", "RULE", "MANUAL"] = Field(
        ...,
        description="Evidence source",
    )
    metric: str | None = Field(default=None, description="Related metric if applicable")
    value: float | None = Field(default=None, description="Observed/measured value")
    description: str = Field(..., description="Human-readable evidence description")
    timestamp: datetime = Field(..., description="Evidence timestamp")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)


class RiskLevel(StrEnum):
    """Risk aggregation levels."""

    NORMAL = "NORMAL"
    ATTENTION = "ATTENTION"
    PRIORITY_CHECK = "PRIORITY_CHECK"


class Recommendation(BaseModel):
    """Action recommendation with safety constraints."""

    model_config = ConfigDict(extra="forbid")

    action_code: str = Field(
        ...,
        description="Action identifier: INCREASE_VENTILATION, ADJUST_VENTILATION, etc.",
    )
    target_type: Literal["DEVICE", "HOUSE", "FLOCK", "STAFF"] = Field(
        ...,
        description="Target entity type",
    )
    target_id: str = Field(..., description="Target entity ID")
    reason: str = Field(..., description="Human-readable rationale")
    evidence: list[EvidenceItem] = Field(default_factory=list, description="Supporting evidence")
    valid_until: datetime = Field(..., description="Recommendation expiry")
    requires_human_approval: bool = Field(
        default=True,
        description="Must be approved by human (BR-CTRL-002)",
    )
    safety_constraints: list[str] = Field(
        default_factory=list,
        description="Safety limits enforced by Control Service",
    )
    priority: Literal["LOW", "MEDIUM", "HIGH"] = Field(default="MEDIUM")


class RiskRequest(BaseModel):
    """Request for risk evaluation."""

    model_config = ConfigDict(extra="forbid")

    house_id: str = Field(..., min_length=1, description="House identifier")
    sensor_values: list[SensorValue] = Field(..., min_length=1)
    forecasts: list[ForecastSummary] = Field(default_factory=list)
    region_observations: list[RegionObservation] = Field(default_factory=list)
    flock_age_days: int | None = Field(
        default=None,
        ge=0,
        description="Current flock age if available",
    )
    flock_stage: str | None = Field(
        default=None,
        description="Development stage: brooding, growing, finishing",
    )


class RiskResult(BaseModel):
    """Structured risk evaluation result."""

    model_config = ConfigDict(extra="forbid")

    level: RiskLevel = Field(..., description="Aggregated risk level")
    evidence: list[EvidenceItem] = Field(
        default_factory=list,
        description="All evidence contributing to risk level",
    )
    source_timestamps: list[datetime] = Field(
        default_factory=list,
        description="Timestamps of source data",
    )
    recommendations: list[Recommendation] = Field(
        default_factory=list,
        description="Action recommendations",
    )
    contributing_factors: dict[str, Any] = Field(
        default_factory=dict,
        description="Breakdown by factor: sensor, forecast, vision, flock",
    )
    rule_version: str = Field(..., description="Risk rule set version")


class RiskResponse(BaseAIResponse):
    """Response for risk evaluation."""

    task_type: Literal["RISK"] = "RISK"
    result: RiskResult
