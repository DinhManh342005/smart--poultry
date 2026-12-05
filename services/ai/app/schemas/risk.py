"""Risk evaluation and recommendation schemas."""

from datetime import datetime
from typing import List, Optional, Literal, Any
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.common import BaseAIResponse


class SensorValue(BaseModel):
    """Current sensor reading for risk evaluation."""
    model_config = ConfigDict(extra="forbid")

    metric: str = Field(..., description="Metric name: TEMPERATURE, HUMIDITY, AIR_QUALITY")
    value: float = Field(..., description="Current value")
    unit: str = Field(..., description="Unit: Cel, %, ppm")
    measured_at: datetime = Field(..., description="Reading timestamp")
    quality: Literal["GOOD", "UNCERTAIN", "BAD"] = Field(default="GOOD")
    threshold_config: Optional[dict] = Field(None, description="House-specific thresholds")


class ForecastSummary(BaseModel):
    """Forecast summary for risk evaluation."""
    model_config = ConfigDict(extra="forbid")

    metric: str
    horizon_minutes: int
    predicted_value: float
    trend: Literal["RISING", "FALLING", "STABLE"]
    confidence: float = Field(..., ge=0.0, le=1.0)


class RegionObservation(BaseModel):
    """Region distribution observation from vision."""
    model_config = ConfigDict(extra="forbid")

    region_id: str
    region_name: str
    chicken_count: int = Field(..., ge=0)
    density_ratio: float = Field(..., ge=0.0, le=1.0)
    distribution_uniformity: float = Field(..., ge=0.0, le=1.0, description="0=clustered, 1=uniform")


class EvidenceItem(BaseModel):
    """Single piece of evidence for risk/recommendation."""
    model_config = ConfigDict(extra="forbid")

    source: Literal["SENSOR", "FORECAST", "VISION", "RULE", "MANUAL"] = Field(..., description="Evidence source")
    metric: Optional[str] = Field(None, description="Related metric if applicable")
    value: Optional[float] = Field(None, description="Observed/measured value")
    description: str = Field(..., description="Human-readable evidence description")
    timestamp: datetime = Field(..., description="Evidence timestamp")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)


from enum import Enum


class RiskLevel(str, Enum):
    """Risk aggregation levels."""
    NORMAL = "NORMAL"
    ATTENTION = "ATTENTION"
    PRIORITY_CHECK = "PRIORITY_CHECK"


class Recommendation(BaseModel):
    """Action recommendation with safety constraints."""
    model_config = ConfigDict(extra="forbid")

    action_code: str = Field(..., description="Action identifier: TURN_ON_FAN, ADJUST_VENTILATION, CHECK_WATER, etc.")
    target_type: Literal["DEVICE", "HOUSE", "FLOCK", "STAFF"] = Field(..., description="Target entity type")
    target_id: str = Field(..., description="Target entity ID")
    reason: str = Field(..., description="Human-readable rationale")
    evidence: List[EvidenceItem] = Field(default_factory=list, description="Supporting evidence")
    valid_until: datetime = Field(..., description="Recommendation expiry")
    requires_human_approval: bool = Field(default=True, description="Must be approved by human (BR-CTRL-002)")
    safety_constraints: List[str] = Field(default_factory=list, description="Safety limits: max_temp, min_humidity, etc.")
    priority: Literal["LOW", "MEDIUM", "HIGH"] = Field(default="MEDIUM")


class RiskRequest(BaseModel):
    """Request for risk evaluation."""
    model_config = ConfigDict(extra="forbid")

    house_id: str = Field(..., description="House identifier")
    sensor_values: List[SensorValue] = Field(..., min_length=1)
    forecasts: List[ForecastSummary] = Field(default_factory=list)
    region_observations: List[RegionObservation] = Field(default_factory=list)
    flock_age_days: Optional[int] = Field(None, ge=0, description="Current flock age if available")
    flock_stage: Optional[str] = Field(None, description="Development stage: brooding, growing, finishing")


class RiskResponse(BaseAIResponse):
    """Response for risk evaluation."""
    task_type: Literal["RISK"] = "RISK"
    result: "RiskResult"


class RiskResult(BaseModel):
    """Structured risk evaluation result."""
    model_config = ConfigDict(extra="forbid")

    level: RiskLevel = Field(..., description="Aggregated risk level")
    evidence: List[EvidenceItem] = Field(default_factory=list, description="All evidence contributing to risk level")
    source_timestamps: List[datetime] = Field(default_factory=list, description="Timestamps of source data")
    recommendations: List[Recommendation] = Field(default_factory=list, description="Action recommendations")
    contributing_factors: dict = Field(default_factory=dict, description="Breakdown by factor: sensor, forecast, vision, flock")
    rule_version: str = Field(..., description="Risk rule set version")