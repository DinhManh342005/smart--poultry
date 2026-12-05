"""Risk aggregation - combines sensor, forecast, vision into risk level."""

from typing import List, Dict, Optional
from datetime import datetime
import logging

from app.schemas.risk import (
    RiskRequest, RiskResult, RiskLevel, EvidenceItem,
    SensorValue, ForecastSummary, RegionObservation
)
from app.core.logging import get_logger

logger = get_logger("risk_aggregator")


# Thresholds per metric (can be overridden by house config)
DEFAULT_THRESHOLDS = {
    "TEMPERATURE": {"normal_max": 30, "attention_max": 33, "critical_min": 15, "critical_max": 36},
    "HUMIDITY": {"normal_max": 70, "attention_max": 80, "critical_min": 30, "critical_max": 90},
    "AIR_QUALITY": {"normal_max": 100, "attention_max": 200, "critical_max": 300},  # ppm CO2 equivalent
    "CO2": {"normal_max": 1500, "attention_max": 2500, "critical_max": 5000},
    "NH3": {"normal_max": 15, "attention_max": 25, "critical_max": 50},  # ppm
}


def evaluate_risk(request: RiskRequest) -> RiskResult:
    """
    Main risk evaluation function.

    Aggregates evidence from:
    1. Current sensor values vs thresholds
    2. Forecast trends
    3. Vision region distribution
    4. Flock age/stage context
    """
    evidence = []
    source_timestamps = []
    factor_scores = {"sensor": 0.0, "forecast": 0.0, "vision": 0.0, "flock": 0.0}

    # 1. Sensor evaluation
    sensor_evidence, sensor_score = _evaluate_sensors(request.sensor_values, request.house_id)
    evidence.extend(sensor_evidence)
    factor_scores["sensor"] = sensor_score
    source_timestamps.extend([e.timestamp for e in sensor_evidence])

    # 2. Forecast evaluation
    forecast_evidence, forecast_score = _evaluate_forecasts(request.forecasts)
    evidence.extend(forecast_evidence)
    factor_scores["forecast"] = forecast_score
    source_timestamps.extend([e.timestamp for e in forecast_evidence])

    # 3. Vision evaluation
    vision_evidence, vision_score = _evaluate_vision(request.region_observations)
    evidence.extend(vision_evidence)
    factor_scores["vision"] = vision_score
    source_timestamps.extend([e.timestamp for e in vision_evidence])

    # 4. Flock context
    flock_evidence, flock_score = _evaluate_flock_context(request.flock_age_days, request.flock_stage)
    evidence.extend(flock_evidence)
    factor_scores["flock"] = flock_score
    source_timestamps.extend([e.timestamp for e in flock_evidence])

    # Aggregate risk level
    # Weighted combination
    weights = {"sensor": 0.4, "forecast": 0.2, "vision": 0.2, "flock": 0.2}
    composite_score = sum(factor_scores[k] * weights[k] for k in weights)

    if composite_score >= 0.7:
        level = RiskLevel.PRIORITY_CHECK
    elif composite_score >= 0.4:
        level = RiskLevel.ATTENTION
    else:
        level = RiskLevel.NORMAL

    # Generate recommendations
    recommendations = _generate_recommendations(level, evidence, request)

    return RiskResult(
        level=level,
        evidence=evidence,
        source_timestamps=source_timestamps,
        recommendations=recommendations,
        contributing_factors=factor_scores,
        rule_version="1.0.0",
    )


def _evaluate_sensors(sensor_values: List[SensorValue], house_id: str) -> tuple[List[EvidenceItem], float]:
    """Evaluate current sensor readings against thresholds."""
    evidence = []
    max_score = 0.0

    for sv in sensor_values:
        thresholds = DEFAULT_THRESHOLDS.get(sv.metric, {})
        if not thresholds:
            continue

        value = sv.value
        score = 0.0
        severity = "NORMAL"

        # Check critical bounds
        if sv.metric in ["TEMPERATURE", "HUMIDITY"]:
            crit_min = thresholds.get("critical_min", 0)
            crit_max = thresholds.get("critical_max", 100)
            if value < crit_min or value > crit_max:
                score = 1.0
                severity = "CRITICAL"
            elif value > thresholds.get("attention_max", 100) or value < thresholds.get("critical_min", 0):
                score = 0.6
                severity = "HIGH"
            elif value > thresholds.get("normal_max", 100):
                score = 0.3
                severity = "MEDIUM"
        else:
            # Air quality, CO2, NH3 - only upper bounds
            if value > thresholds.get("critical_max", 1000):
                score = 1.0
                severity = "CRITICAL"
            elif value > thresholds.get("attention_max", 1000):
                score = 0.6
                severity = "HIGH"
            elif value > thresholds.get("normal_max", 1000):
                score = 0.3
                severity = "MEDIUM"

        max_score = max(max_score, score)

        if score > 0:
            evidence.append(EvidenceItem(
                source="SENSOR",
                metric=sv.metric,
                value=value,
                description=f"{sv.metric} {value} {sv.unit} - {severity} (threshold: {thresholds})",
                timestamp=sv.measured_at,
                confidence=0.9 if sv.quality == "GOOD" else 0.5,
            ))

    return evidence, max_score


def _evaluate_forecasts(forecasts: List[ForecastSummary]) -> tuple[List[EvidenceItem], float]:
    """Evaluate forecast trends for upcoming risk."""
    evidence = []
    max_score = 0.0

    for fc in forecasts:
        score = 0.0
        if fc.trend == "RISING" and fc.confidence > 0.7:
            # Rising trend with high confidence = risk
            score = min(0.8, fc.confidence * 0.8)
        elif fc.trend == "FALLING" and fc.metric in ["TEMPERATURE", "HUMIDITY"] and fc.confidence > 0.7:
            # Falling temp/humidity can also be risk
            score = min(0.5, fc.confidence * 0.5)

        max_score = max(max_score, score)

        if score > 0:
            evidence.append(EvidenceItem(
                source="FORECAST",
                metric=fc.metric,
                value=fc.predicted_value,
                description=f"{fc.metric} forecast: {fc.trend} to {fc.predicted_value:.1f} in {fc.horizon_minutes}min (confidence: {fc.confidence:.0%})",
                timestamp=fc.predicted_time if hasattr(fc, 'predicted_time') else datetime.utcnow(),
                confidence=fc.confidence,
            ))

    return evidence, max_score


def _evaluate_vision(observations: List[RegionObservation]) -> tuple[List[EvidenceItem], float]:
    """Evaluate vision-based region distribution for crowding/piling."""
    evidence = []
    max_score = 0.0

    for obs in observations:
        # High density in one region = piling risk
        if obs.density_ratio > 0.7:
            score = min(0.6, obs.density_ratio)
            severity = "HIGH" if obs.density_ratio > 0.85 else "MEDIUM"
        elif obs.density_ratio > 0.5:
            score = 0.3
            severity = "LOW"
        else:
            score = 0.0
            severity = "NORMAL"

        max_score = max(max_score, score)

        if score > 0:
            evidence.append(EvidenceItem(
                source="VISION",
                metric="region_density",
                value=obs.density_ratio,
                description=f"Region {obs.region_name}: {obs.chicken_count} chickens, density {obs.density_ratio:.0%} - {severity}",
                timestamp=datetime.utcnow(),
                confidence=0.8,
            ))

    return evidence, max_score


def _evaluate_flock_context(age_days: Optional[int], stage: Optional[str]) -> tuple[List[EvidenceItem], float]:
    """Evaluate flock age/stage for context-sensitive thresholds."""
    evidence = []
    score = 0.0

    if age_days is not None:
        if age_days < 7:
            # Brooding - more sensitive to temp
            score = 0.2
            evidence.append(EvidenceItem(
                source="RULE",
                metric="flock_age",
                value=age_days,
                description=f"Brooding phase (day {age_days}) - higher temperature sensitivity",
                timestamp=datetime.utcnow(),
                confidence=1.0,
            ))
        elif age_days > 35:
            # Finishing - higher density, heat stress risk
            score = 0.3
            evidence.append(EvidenceItem(
                source="RULE",
                metric="flock_age",
                value=age_days,
                description=f"Finishing phase (day {age_days}) - heat stress and density risk",
                timestamp=datetime.utcnow(),
                confidence=1.0,
            ))

    return evidence, score


def _generate_recommendations(
    level: RiskLevel,
    evidence: List[EvidenceItem],
    request: RiskRequest,
) -> List:
    """Generate actionable recommendations based on risk level and evidence."""
    from app.schemas.risk import Recommendation

    recommendations = []

    if level == RiskLevel.NORMAL:
        return recommendations

    # Temperature recommendations
    temp_evidence = [e for e in evidence if e.metric == "TEMPERATURE" and e.value is not None]
    if temp_evidence:
        max_temp = max(e.value for e in temp_evidence)
        if max_temp > 33:
            recommendations.append(Recommendation(
                action_code="INCREASE_VENTILATION",
                target_type="DEVICE",
                target_id="fan_main",
                reason=f"Temperature {max_temp:.1f}°C exceeds critical threshold",
                evidence=temp_evidence,
                valid_until=datetime.utcnow().replace(hour=23, minute=59),
                requires_human_approval=True,
                safety_constraints=["max_fan_speed_100%", "min_temp_18C"],
                priority="HIGH",
            ))
        elif max_temp > 30:
            recommendations.append(Recommendation(
                action_code="ADJUST_VENTILATION",
                target_type="DEVICE",
                target_id="fan_main",
                reason=f"Temperature {max_temp:.1f}°C approaching attention threshold",
                evidence=temp_evidence,
                valid_until=datetime.utcnow().replace(hour=23, minute=59),
                requires_human_approval=True,
                safety_constraints=["max_fan_speed_80%"],
                priority="MEDIUM",
            ))

    # Humidity recommendations
    hum_evidence = [e for e in evidence if e.metric == "HUMIDITY" and e.value is not None]
    if hum_evidence:
        max_hum = max(e.value for e in hum_evidence)
        if max_hum > 80:
            recommendations.append(Recommendation(
                action_code="INCREASE_VENTILATION",
                target_type="DEVICE",
                target_id="fan_main",
                reason=f"Humidity {max_hum:.1f}% exceeds attention threshold",
                evidence=hum_evidence,
                valid_until=datetime.utcnow().replace(hour=23, minute=59),
                requires_human_approval=True,
                safety_constraints=["max_fan_speed_100%"],
                priority="MEDIUM",
            ))

    # Air quality
    aq_evidence = [e for e in evidence if e.metric in ["AIR_QUALITY", "CO2", "NH3"] and e.value is not None]
    if aq_evidence:
        recommendations.append(Recommendation(
            action_code="INCREASE_VENTILATION",
            target_type="DEVICE",
            target_id="fan_main",
            reason="Air quality parameters elevated",
            evidence=aq_evidence,
            valid_until=datetime.utcnow().replace(hour=23, minute=59),
            requires_human_approval=True,
            safety_constraints=["max_fan_speed_100%"],
            priority="HIGH" if any(e.value and e.value > 300 for e in aq_evidence) else "MEDIUM",
        ))

    # Vision - piling
    vision_evidence = [e for e in evidence if e.source == "VISION"]
    if vision_evidence:
        recommendations.append(Recommendation(
            action_code="CHECK_FLOCK_DISTRIBUTION",
            target_type="STAFF",
            target_id="farm_staff",
            reason="Uneven chicken distribution detected - possible piling",
            evidence=vision_evidence,
            valid_until=datetime.utcnow().replace(hour=23, minute=59),
            requires_human_approval=True,
            safety_constraints=[],
            priority="MEDIUM",
        ))

    return recommendations