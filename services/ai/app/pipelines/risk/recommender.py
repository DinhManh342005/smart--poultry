"""Recommendation engine - rule-based action suggestions."""

from typing import List, Dict
from datetime import datetime, timedelta

from app.schemas.risk import Recommendation, EvidenceItem, RiskLevel


ACTION_CATALOG = {
    "INCREASE_VENTILATION": {
        "description": "Increase fan speed or open vents",
        "target_type": "DEVICE",
        "default_target": "fan_main",
        "safety_constraints": ["max_fan_speed_100%", "min_temp_18C"],
    },
    "DECREASE_VENTILATION": {
        "description": "Decrease fan speed or close vents",
        "target_type": "DEVICE",
        "default_target": "fan_main",
        "safety_constraints": ["min_fan_speed_20%", "max_temp_32C"],
    },
    "ADJUST_HEATING": {
        "description": "Turn on/off or adjust heater",
        "target_type": "DEVICE",
        "default_target": "heater_main",
        "safety_constraints": ["max_temp_32C", "min_temp_18C"],
    },
    "CHECK_WATER_SYSTEM": {
        "description": "Inspect water lines, nipples, pressure",
        "target_type": "STAFF",
        "default_target": "farm_staff",
        "safety_constraints": [],
    },
    "CHECK_FEED_SYSTEM": {
        "description": "Inspect feed lines, augers, silo levels",
        "target_type": "STAFF",
        "default_target": "farm_staff",
        "safety_constraints": [],
    },
    "CHECK_FLOCK_DISTRIBUTION": {
        "description": "Walk house to check for piling, uneven distribution",
        "target_type": "STAFF",
        "default_target": "farm_staff",
        "safety_constraints": [],
    },
    "ALERT_VETERINARIAN": {
        "description": "Notify veterinarian for health assessment",
        "target_type": "STAFF",
        "default_target": "veterinarian",
        "safety_constraints": [],
    },
}


def get_recommendations_for_evidence(
    evidence: List[EvidenceItem],
    risk_level: RiskLevel,
    flock_age_days: int = None,
) -> List[Recommendation]:
    """
    Generate recommendations based on evidence patterns.

    This is a rule-based system - no ML, fully traceable.
    """
    recommendations = []
    now = datetime.utcnow()
    valid_until = now.replace(hour=23, minute=59)

    # Group evidence by metric
    by_metric = {}
    for e in evidence:
        key = e.metric or e.source
        by_metric.setdefault(key, []).append(e)

    # Temperature rules
    if "TEMPERATURE" in by_metric:
        temps = [e.value for e in by_metric["TEMPERATURE"] if e.value is not None]
        if temps:
            max_temp = max(temps)
            if max_temp > 33:
                recommendations.append(_make_rec(
                    "INCREASE_VENTILATION",
                    f"Critical temperature: {max_temp:.1f}°C",
                    by_metric["TEMPERATURE"],
                    "HIGH",
                    valid_until,
                ))
            elif max_temp > 30:
                recommendations.append(_make_rec(
                    "ADJUST_VENTILATION",
                    f"Elevated temperature: {max_temp:.1f}°C",
                    by_metric["TEMPERATURE"],
                    "MEDIUM",
                    valid_until,
                ))
            elif max_temp < 18 and flock_age_days and flock_age_days < 14:
                recommendations.append(_make_rec(
                    "ADJUST_HEATING",
                    f"Low temperature for young flock: {max_temp:.1f}°C",
                    by_metric["TEMPERATURE"],
                    "HIGH",
                    valid_until,
                ))

    # Humidity rules
    if "HUMIDITY" in by_metric:
        hums = [e.value for e in by_metric["HUMIDITY"] if e.value is not None]
        if hums:
            max_hum = max(hums)
            if max_hum > 80:
                recommendations.append(_make_rec(
                    "INCREASE_VENTILATION",
                    f"High humidity: {max_hum:.1f}%",
                    by_metric["HUMIDITY"],
                    "MEDIUM",
                    valid_until,
                ))
            elif max_hum < 40 and flock_age_days and flock_age_days < 14:
                recommendations.append(_make_rec(
                    "CHECK_WATER_SYSTEM",
                    f"Low humidity may indicate water issue: {max_hum:.1f}%",
                    by_metric["HUMIDITY"],
                    "MEDIUM",
                    valid_until,
                ))

    # Air quality rules
    for metric in ["AIR_QUALITY", "CO2", "NH3"]:
        if metric in by_metric:
            vals = [e.value for e in by_metric[metric] if e.value is not None]
            if vals:
                max_val = max(vals)
                thresholds = {"AIR_QUALITY": 200, "CO2": 2500, "NH3": 25}
                if max_val > thresholds.get(metric, 1000):
                    recommendations.append(_make_rec(
                        "INCREASE_VENTILATION",
                        f"High {metric}: {max_val:.0f}",
                        by_metric[metric],
                        "HIGH",
                        valid_until,
                    ))

    # Vision rules
    if "region_density" in by_metric:
        recommendations.append(_make_rec(
            "CHECK_FLOCK_DISTRIBUTION",
            "Uneven chicken distribution detected",
            by_metric["region_density"],
            "MEDIUM",
            valid_until,
        ))

    # Forecast trend rules
    if "FORECAST" in by_metric:
        for e in by_metric["FORECAST"]:
            if "RISING" in e.description and e.confidence > 0.7:
                recommendations.append(_make_rec(
                    "INCREASE_VENTILATION",
                    f"Forecast indicates rising trend: {e.description}",
                    [e],
                    "MEDIUM",
                    valid_until,
                ))

    # Deduplicate by action_code
    seen = set()
    unique = []
    for r in recommendations:
        if r.action_code not in seen:
            seen.add(r.action_code)
            unique.append(r)

    return unique


def _make_rec(
    action_code: str,
    reason: str,
    evidence: List[EvidenceItem],
    priority: str,
    valid_until: datetime,
) -> Recommendation:
    """Create recommendation from action catalog."""
    catalog = ACTION_CATALOG.get(action_code, {})
    return Recommendation(
        action_code=action_code,
        target_type=catalog.get("target_type", "STAFF"),
        target_id=catalog.get("default_target", "farm_staff"),
        reason=reason,
        evidence=evidence,
        valid_until=valid_until,
        requires_human_approval=True,
        safety_constraints=catalog.get("safety_constraints", []),
        priority=priority,
    )