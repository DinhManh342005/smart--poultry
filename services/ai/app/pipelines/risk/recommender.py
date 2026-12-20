"""Recommendation engine - rule-based, explainable action suggestions."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from app.core.config import settings
from app.schemas.risk import EvidenceItem, Recommendation, RiskLevel

TargetType = Literal["DEVICE", "HOUSE", "FLOCK", "STAFF"]
PriorityType = Literal["LOW", "MEDIUM", "HIGH"]

ACTION_CATALOG: dict[str, dict[str, Any]] = {
    "INCREASE_VENTILATION": {
        "description": "Increase fan speed or open ventilation louvers",
        "target_type": "DEVICE",
        "default_target": "fan_main",
        "safety_constraints": [
            "max_fan_speed_100%",
            "enforce_house_threshold_bounds",
            "verify_sensor_freshness",
        ],
    },
    "ADJUST_VENTILATION": {
        "description": "Moderately step up ventilation airflow",
        "target_type": "DEVICE",
        "default_target": "fan_main",
        "safety_constraints": [
            "max_fan_speed_80%",
            "enforce_house_threshold_bounds",
        ],
    },
    "DECREASE_VENTILATION": {
        "description": "Reduce fan speed while maintaining minimum air exchange",
        "target_type": "DEVICE",
        "default_target": "fan_main",
        "safety_constraints": [
            "min_fan_speed_20%",
            "enforce_house_threshold_bounds",
        ],
    },
    "ADJUST_HEATING": {
        "description": "Adjust brooder/heater output within house policy bounds",
        "target_type": "DEVICE",
        "default_target": "heater_main",
        "safety_constraints": [
            "enforce_house_threshold_bounds",
            "hard_safety_cutoff_active",
        ],
    },
    "CHECK_SENSOR_CONNECTIVITY": {
        "description": "Inspect sensor wiring, power, and telemetry link before automated control",
        "target_type": "DEVICE",
        "default_target": "sensor_node",
        "safety_constraints": ["block_automatic_control_on_bad_quality"],
    },
    "CHECK_WATER_SYSTEM": {
        "description": "Inspect water lines, nipples, and pressure",
        "target_type": "STAFF",
        "default_target": "farm_staff",
        "safety_constraints": [],
    },
    "CHECK_FEED_SYSTEM": {
        "description": "Inspect feed lines, augers, and silo levels",
        "target_type": "STAFF",
        "default_target": "farm_staff",
        "safety_constraints": [],
    },
    "CHECK_FLOCK_DISTRIBUTION": {
        "description": "Walk house to inspect crowding/piling and thermal comfort",
        "target_type": "STAFF",
        "default_target": "farm_staff",
        "safety_constraints": [],
    },
    "ALERT_VETERINARIAN": {
        "description": "Notify veterinarian/husbandry lead for on-site flock inspection",
        "target_type": "STAFF",
        "default_target": "veterinarian",
        "safety_constraints": [],
    },
}


def get_recommendations_for_evidence(
    evidence: list[EvidenceItem],
    risk_level: RiskLevel,
    flock_age_days: int | None = None,
    threshold_overrides: dict[str, dict[str, float]] | None = None,
) -> list[Recommendation]:
    """Generate deduplicated, traceable rule-based recommendations from evidence."""
    if risk_level == RiskLevel.NORMAL and not any(
        "quality" in e.description.lower() for e in evidence
    ):
        return []

    now = datetime.now(UTC)
    valid_until = now + timedelta(minutes=30)
    overrides = threshold_overrides or {}

    by_metric: dict[str, list[EvidenceItem]] = {}
    for item in evidence:
        key = item.metric or item.source
        by_metric.setdefault(key, []).append(item)

    recommendations: list[Recommendation] = []

    # Data quality / sensor connectivity issues
    quality_evidence = [e for e in evidence if e.metric and e.metric.endswith("_QUALITY")]
    if quality_evidence:
        recommendations.append(
            make_recommendation(
                action_code="CHECK_SENSOR_CONNECTIVITY",
                reason="Invalid or degraded sensor telemetry detected",
                evidence=quality_evidence,
                priority="HIGH",
                valid_until=valid_until,
            )
        )

    # Temperature rules derived from house/fallback configuration (DEC-016)
    temp_thresholds, _ = settings.get_metric_thresholds(
        "TEMPERATURE",
        overrides.get("TEMPERATURE"),
    )
    if "TEMPERATURE" in by_metric:
        temps = [e.value for e in by_metric["TEMPERATURE"] if e.value is not None]
        if temps:
            max_temp = max(temps)
            min_temp = min(temps)
            att_max = temp_thresholds.get("attention_max")
            norm_max = temp_thresholds.get("normal_max")
            crit_min = temp_thresholds.get("critical_min")
            brooding_floor = temp_thresholds.get("brooding_min", crit_min)

            if att_max is not None and max_temp > att_max:
                recommendations.append(
                    make_recommendation(
                        action_code="INCREASE_VENTILATION",
                        reason=(
                            f"Temperature ({max_temp:.1f} Cel) exceeds "
                            f"attention threshold ({att_max:.1f} Cel)"
                        ),
                        evidence=by_metric["TEMPERATURE"],
                        priority="HIGH",
                        valid_until=valid_until,
                    )
                )
            elif norm_max is not None and max_temp > norm_max:
                recommendations.append(
                    make_recommendation(
                        action_code="ADJUST_VENTILATION",
                        reason=(
                            f"Temperature ({max_temp:.1f} Cel) exceeds "
                            f"normal upper limit ({norm_max:.1f} Cel)"
                        ),
                        evidence=by_metric["TEMPERATURE"],
                        priority="MEDIUM",
                        valid_until=valid_until,
                    )
                )
            elif (crit_min is not None and min_temp < crit_min) or (
                flock_age_days is not None
                and flock_age_days < 14
                and brooding_floor is not None
                and min_temp < brooding_floor
            ):
                recommendations.append(
                    make_recommendation(
                        action_code="ADJUST_HEATING",
                        reason=f"Low temperature ({min_temp:.1f} Cel) for current flock stage",
                        evidence=by_metric["TEMPERATURE"],
                        priority="HIGH",
                        valid_until=valid_until,
                    )
                )

    # Humidity rules
    hum_thresholds, _ = settings.get_metric_thresholds("HUMIDITY", overrides.get("HUMIDITY"))
    if "HUMIDITY" in by_metric:
        hums = [e.value for e in by_metric["HUMIDITY"] if e.value is not None]
        if hums:
            max_hum = max(hums)
            min_hum = min(hums)
            hum_att_max = hum_thresholds.get("attention_max")
            hum_early_min = hum_thresholds.get(
                "early_stage_min", hum_thresholds.get("critical_min")
            )
            if hum_att_max is not None and max_hum > hum_att_max:
                recommendations.append(
                    make_recommendation(
                        action_code="INCREASE_VENTILATION",
                        reason=f"High humidity ({max_hum:.1f}%) exceeds attention limit",
                        evidence=by_metric["HUMIDITY"],
                        priority="MEDIUM",
                        valid_until=valid_until,
                    )
                )
            elif (
                hum_early_min is not None
                and min_hum < hum_early_min
                and flock_age_days is not None
                and flock_age_days < 14
            ):
                recommendations.append(
                    make_recommendation(
                        action_code="CHECK_WATER_SYSTEM",
                        reason=f"Low humidity ({min_hum:.1f}%) during early flock stage",
                        evidence=by_metric["HUMIDITY"],
                        priority="MEDIUM",
                        valid_until=valid_until,
                    )
                )

    # Air quality / gases
    for gas_metric in ("AIR_QUALITY", "CO2", "NH3"):
        if gas_metric in by_metric:
            gas_thresholds, _ = settings.get_metric_thresholds(
                gas_metric,
                overrides.get(gas_metric),
            )
            vals = [e.value for e in by_metric[gas_metric] if e.value is not None]
            gas_att_max = gas_thresholds.get("attention_max")
            if vals and gas_att_max is not None and max(vals) > gas_att_max:
                recommendations.append(
                    make_recommendation(
                        action_code="INCREASE_VENTILATION",
                        reason=f"Elevated {gas_metric} ({max(vals):.0f})",
                        evidence=by_metric[gas_metric],
                        priority="HIGH",
                        valid_until=valid_until,
                    )
                )

    # Vision crowding / piling
    if "region_density" in by_metric:
        recommendations.append(
            make_recommendation(
                action_code="CHECK_FLOCK_DISTRIBUTION",
                reason="Uneven chicken distribution / dense clustering detected",
                evidence=by_metric["region_density"],
                priority="MEDIUM",
                valid_until=valid_until,
            )
        )

    # Rising forecast trend
    forecast_items = [e for e in evidence if e.source == "FORECAST"]
    for fc_ev in forecast_items:
        if "RISING" in fc_ev.description and fc_ev.confidence > 0.7:
            recommendations.append(
                make_recommendation(
                    action_code="ADJUST_VENTILATION",
                    reason=f"Forecast trend warning: {fc_ev.description}",
                    evidence=[fc_ev],
                    priority="MEDIUM",
                    valid_until=valid_until,
                )
            )

    # Deduplicate by action_code while keeping highest priority first
    seen: set[str] = set()
    unique: list[Recommendation] = []
    for rec in recommendations:
        if rec.action_code not in seen:
            seen.add(rec.action_code)
            unique.append(rec)

    return unique


def make_recommendation(
    action_code: str,
    reason: str,
    evidence: list[EvidenceItem],
    priority: PriorityType,
    valid_until: datetime,
) -> Recommendation:
    """Instantiate a Recommendation backed by ACTION_CATALOG."""
    catalog = ACTION_CATALOG.get(action_code, {})
    target_type: TargetType = catalog.get("target_type", "STAFF")
    target_id: str = str(catalog.get("default_target", "farm_staff"))
    constraints: list[str] = list(catalog.get("safety_constraints", []))

    return Recommendation(
        action_code=action_code,
        target_type=target_type,
        target_id=target_id,
        reason=reason,
        evidence=evidence,
        valid_until=valid_until,
        requires_human_approval=True,
        safety_constraints=constraints,
        priority=priority,
    )
