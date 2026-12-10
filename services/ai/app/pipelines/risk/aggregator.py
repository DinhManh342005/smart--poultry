"""Risk aggregation - combines sensor, forecast, vision, and flock context."""

from __future__ import annotations

from datetime import UTC, datetime

from app.core.config import settings
from app.core.logging import get_logger
from app.pipelines.risk.recommender import get_recommendations_for_evidence
from app.schemas.risk import (
    EvidenceItem,
    ForecastSummary,
    RegionObservation,
    RiskLevel,
    RiskRequest,
    RiskResult,
    SensorValue,
)

logger = get_logger("risk_aggregator")


def evaluate_risk(request: RiskRequest) -> tuple[RiskResult, bool]:
    """
    Aggregate evidence from sensor readings, forecasts, vision, and flock context.

    Returns:
        (RiskResult, used_fallback_thresholds)
    """
    evidence: list[EvidenceItem] = []
    source_timestamps: list[datetime] = []
    factor_scores: dict[str, float] = {
        "sensor": 0.0,
        "forecast": 0.0,
        "vision": 0.0,
        "flock": 0.0,
    }

    sensor_evidence, sensor_score, used_fallback, overrides = _evaluate_sensors(
        request.sensor_values
    )
    evidence.extend(sensor_evidence)
    factor_scores["sensor"] = sensor_score
    source_timestamps.extend(sv.measured_at for sv in request.sensor_values)

    forecast_evidence, forecast_score = _evaluate_forecasts(request.forecasts)
    evidence.extend(forecast_evidence)
    factor_scores["forecast"] = forecast_score
    source_timestamps.extend(e.timestamp for e in forecast_evidence)

    vision_evidence, vision_score = _evaluate_vision(request.region_observations)
    evidence.extend(vision_evidence)
    factor_scores["vision"] = vision_score
    source_timestamps.extend(e.timestamp for e in vision_evidence)

    flock_evidence, flock_score = _evaluate_flock_context(
        request.flock_age_days,
        request.flock_stage,
    )
    evidence.extend(flock_evidence)
    factor_scores["flock"] = flock_score

    weights = {"sensor": 0.45, "forecast": 0.20, "vision": 0.20, "flock": 0.15}
    composite_score = sum(factor_scores[k] * weights[k] for k in weights)

    # Critical single-factor escalation ensures extreme temperature/bad sensor isn't diluted
    if composite_score >= 0.7 or sensor_score >= 0.95:
        level = RiskLevel.PRIORITY_CHECK
    elif composite_score >= 0.35 or sensor_score >= 0.55 or vision_score >= 0.6:
        level = RiskLevel.ATTENTION
    else:
        level = RiskLevel.NORMAL

    recommendations = get_recommendations_for_evidence(
        evidence=evidence,
        risk_level=level,
        flock_age_days=request.flock_age_days,
        threshold_overrides=overrides,
    )

    result = RiskResult(
        level=level,
        evidence=evidence,
        source_timestamps=source_timestamps,
        recommendations=recommendations,
        contributing_factors={
            **factor_scores,
            "composite_score": round(composite_score, 4),
        },
        rule_version=settings.risk_rule_version,
    )
    return result, used_fallback


def _evaluate_sensors(
    sensor_values: list[SensorValue],
) -> tuple[list[EvidenceItem], float, bool, dict[str, dict[str, float]]]:
    """Evaluate sensor readings using house threshold_config when provided (DEC-016)."""
    evidence: list[EvidenceItem] = []
    max_score = 0.0
    used_any_fallback = False
    overrides: dict[str, dict[str, float]] = {}

    for sv in sensor_values:
        # Data quality condition must not be silently treated as normal numeric data
        if sv.quality == "BAD":
            max_score = max(max_score, 0.65)
            evidence.append(
                EvidenceItem(
                    source="SENSOR",
                    metric=f"{sv.metric}_QUALITY",
                    value=None,
                    description=(
                        f"{sv.metric} sensor reported BAD quality — excluded from numeric "
                        "threshold evaluation; inspect device connectivity"
                    ),
                    timestamp=sv.measured_at,
                    confidence=1.0,
                )
            )
            continue

        thresholds, is_fallback = settings.get_metric_thresholds(
            sv.metric,
            sv.threshold_config,
        )
        if not thresholds:
            continue
        if is_fallback:
            used_any_fallback = True
        elif sv.threshold_config:
            overrides[sv.metric] = thresholds

        value = sv.value
        score = 0.0
        severity = "NORMAL"

        if "critical_min" in thresholds:
            crit_min = thresholds["critical_min"]
            crit_max = thresholds["critical_max"]
            att_max = thresholds.get("attention_max", crit_max)
            norm_max = thresholds.get("normal_max", att_max)

            if value < crit_min or value > crit_max:
                score = 1.0
                severity = "CRITICAL"
            elif value > att_max:
                score = 0.65
                severity = "HIGH"
            elif value > norm_max:
                score = 0.35
                severity = "MEDIUM"
        else:
            crit_max = thresholds.get("critical_max", 1000.0)
            att_max = thresholds.get("attention_max", crit_max)
            norm_max = thresholds.get("normal_max", att_max)
            if value > crit_max:
                score = 1.0
                severity = "CRITICAL"
            elif value > att_max:
                score = 0.65
                severity = "HIGH"
            elif value > norm_max:
                score = 0.35
                severity = "MEDIUM"

        max_score = max(max_score, score)
        if score > 0:
            evidence.append(
                EvidenceItem(
                    source="SENSOR",
                    metric=sv.metric,
                    value=value,
                    description=(
                        f"{sv.metric} {value} {sv.unit} — {severity} (thresholds: {thresholds})"
                    ),
                    timestamp=sv.measured_at,
                    confidence=0.95 if sv.quality == "GOOD" else 0.6,
                )
            )

    return evidence, max_score, used_any_fallback, overrides


def _evaluate_forecasts(
    forecasts: list[ForecastSummary],
) -> tuple[list[EvidenceItem], float]:
    """Evaluate forecast trends for upcoming risk."""
    evidence: list[EvidenceItem] = []
    max_score = 0.0
    now = datetime.now(UTC)

    for fc in forecasts:
        score = 0.0
        if fc.trend == "RISING" and fc.confidence > 0.7:
            score = min(0.8, fc.confidence * 0.8)
        elif (
            fc.trend == "FALLING"
            and fc.metric in {"TEMPERATURE", "HUMIDITY"}
            and fc.confidence > 0.7
        ):
            score = min(0.5, fc.confidence * 0.5)

        max_score = max(max_score, score)
        if score > 0:
            evidence.append(
                EvidenceItem(
                    source="FORECAST",
                    metric=fc.metric,
                    value=fc.predicted_value,
                    description=(
                        f"{fc.metric} forecast: {fc.trend} to {fc.predicted_value:.1f} "
                        f"in {fc.horizon_minutes}min (confidence: {fc.confidence:.0%})"
                    ),
                    timestamp=fc.predicted_time or now,
                    confidence=fc.confidence,
                )
            )

    return evidence, max_score


def _evaluate_vision(
    observations: list[RegionObservation],
) -> tuple[list[EvidenceItem], float]:
    """Evaluate vision-based region distribution for crowding/piling."""
    evidence: list[EvidenceItem] = []
    max_score = 0.0
    now = datetime.now(UTC)

    for obs in observations:
        if obs.density_ratio > 0.7:
            score = min(0.75, obs.density_ratio)
            severity = "HIGH" if obs.density_ratio > 0.85 else "MEDIUM"
        elif obs.density_ratio > 0.5 or obs.distribution_uniformity < 0.35:
            score = 0.35
            severity = "LOW"
        else:
            score = 0.0
            severity = "NORMAL"

        max_score = max(max_score, score)
        if score > 0:
            evidence.append(
                EvidenceItem(
                    source="VISION",
                    metric="region_density",
                    value=obs.density_ratio,
                    description=(
                        f"Region {obs.region_name}: {obs.chicken_count} chickens, "
                        f"density {obs.density_ratio:.0%}, "
                        f"uniformity {obs.distribution_uniformity:.2f} — {severity}"
                    ),
                    timestamp=obs.observed_at or now,
                    confidence=0.85,
                )
            )

    return evidence, max_score


def _evaluate_flock_context(
    age_days: int | None,
    stage: str | None,
) -> tuple[list[EvidenceItem], float]:
    """Evaluate flock age/stage sensitivity factor."""
    evidence: list[EvidenceItem] = []
    score = 0.0
    now = datetime.now(UTC)

    if age_days is not None:
        if age_days < 7 or (stage and stage.lower() == "brooding"):
            score = 0.2
            evidence.append(
                EvidenceItem(
                    source="RULE",
                    metric="flock_age",
                    value=float(age_days),
                    description=f"Brooding phase (day {age_days}) — higher thermal sensitivity",
                    timestamp=now,
                    confidence=1.0,
                )
            )
        elif age_days > 35 or (stage and stage.lower() == "finishing"):
            score = 0.3
            evidence.append(
                EvidenceItem(
                    source="RULE",
                    metric="flock_age",
                    value=float(age_days),
                    description=(
                        f"Finishing phase (day {age_days}) — heat stress & crowding sensitivity"
                    ),
                    timestamp=now,
                    confidence=1.0,
                )
            )

    return evidence, score
