"""Unit and API tests for Risk Aggregation and Safety-Constrained Recommendations."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_risk_normal_when_sensors_within_house_thresholds() -> None:
    """House-provided `threshold_config` yields NORMAL risk and no fallback warning."""
    now = datetime.now(UTC).isoformat()
    resp = client.post(
        "/internal/v1/risk/evaluate",
        json={
            "house_id": "house-01",
            "sensor_values": [
                {
                    "metric": "TEMPERATURE",
                    "value": 28.5,
                    "unit": "Cel",
                    "measured_at": now,
                    "quality": "GOOD",
                    "threshold_config": {
                        "normal_max": 31.0,
                        "attention_max": 33.5,
                        "critical_min": 18.0,
                        "critical_max": 36.0,
                    },
                }
            ],
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["result"]["level"] == "NORMAL"
    assert body["result"]["recommendations"] == []
    assert body["warnings"] == []


def test_risk_escalates_on_critical_temperature_and_requires_human_approval() -> None:
    """Critical temperature escalates to PRIORITY_CHECK with approval-gated ventilation action."""
    now = datetime.now(UTC).isoformat()
    resp = client.post(
        "/internal/v1/risk/evaluate",
        json={
            "house_id": "house-01",
            "sensor_values": [
                {
                    "metric": "TEMPERATURE",
                    "value": 37.2,
                    "unit": "Cel",
                    "measured_at": now,
                    "quality": "GOOD",
                }
            ],
            "forecasts": [
                {
                    "metric": "TEMPERATURE",
                    "horizon_minutes": 10,
                    "predicted_value": 38.0,
                    "trend": "RISING",
                    "confidence": 0.9,
                }
            ],
            "region_observations": [
                {
                    "region_id": "corner_nw",
                    "region_name": "North-West Corner",
                    "chicken_count": 180,
                    "density_ratio": 0.82,
                    "distribution_uniformity": 0.25,
                }
            ],
            "flock_age_days": 38,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["result"]["level"] == "PRIORITY_CHECK"
    recs = body["result"]["recommendations"]
    codes = {r["action_code"] for r in recs}
    assert "INCREASE_VENTILATION" in codes
    assert "CHECK_FLOCK_DISTRIBUTION" in codes
    assert all(r["requires_human_approval"] is True for r in recs)
    assert any(w["code"] == "FALLBACK_THRESHOLDS_USED" for w in body["warnings"])


def test_bad_sensor_quality_triggers_connectivity_check_not_thermal_action() -> None:
    """`quality='BAD'` reading is treated as data-quality fault rather than valid temperature."""
    now = datetime.now(UTC).isoformat()
    resp = client.post(
        "/internal/v1/risk/evaluate",
        json={
            "house_id": "house-02",
            "sensor_values": [
                {
                    "metric": "TEMPERATURE",
                    "value": -999.0,
                    "unit": "Cel",
                    "measured_at": now,
                    "quality": "BAD",
                    "threshold_config": {
                        "normal_max": 30.0,
                        "attention_max": 33.0,
                        "critical_min": 16.0,
                        "critical_max": 36.0,
                    },
                }
            ],
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["result"]["level"] == "ATTENTION"
    recs = body["result"]["recommendations"]
    codes = {r["action_code"] for r in recs}
    assert "CHECK_SENSOR_CONNECTIVITY" in codes
    assert "ADJUST_HEATING" not in codes


def test_custom_house_thresholds_drive_ventilation_and_heating_recommendations() -> None:
    """Custom per-house thresholds (DEC-016) control risk & recommendations without hardcode."""
    now = datetime.now(UTC).isoformat()

    # Brooding house: 32.0 Cel is within custom normal_max=33.0 -> NORMAL, no warning
    brooding_cfg = {
        "normal_max": 33.0,
        "attention_max": 35.0,
        "critical_min": 28.0,
        "critical_max": 37.0,
        "brooding_min": 29.0,
    }
    ok_resp = client.post(
        "/internal/v1/risk/evaluate",
        json={
            "house_id": "house-brood",
            "flock_age_days": 5,
            "sensor_values": [
                {
                    "metric": "TEMPERATURE",
                    "value": 32.0,
                    "unit": "Cel",
                    "measured_at": now,
                    "quality": "GOOD",
                    "threshold_config": brooding_cfg,
                }
            ],
        },
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["result"]["level"] == "NORMAL"
    assert ok_resp.json()["result"]["recommendations"] == []
    assert ok_resp.json()["warnings"] == []

    # Same brooding house at 26.5 Cel (< critical_min=28.0) -> ADJUST_HEATING
    cold_resp = client.post(
        "/internal/v1/risk/evaluate",
        json={
            "house_id": "house-brood",
            "flock_age_days": 5,
            "sensor_values": [
                {
                    "metric": "TEMPERATURE",
                    "value": 26.5,
                    "unit": "Cel",
                    "measured_at": now,
                    "quality": "GOOD",
                    "threshold_config": brooding_cfg,
                }
            ],
        },
    )
    assert cold_resp.status_code == 200
    cold_codes = {r["action_code"] for r in cold_resp.json()["result"]["recommendations"]}
    assert "ADJUST_HEATING" in cold_codes
    assert cold_resp.json()["warnings"] == []

    # Finishing house with lower thresholds: 28.5 Cel (> attention_max=27.0) -> INCREASE_VENTILATION
    finishing_cfg = {
        "normal_max": 24.0,
        "attention_max": 27.0,
        "critical_min": 16.0,
        "critical_max": 30.0,
    }
    hot_resp = client.post(
        "/internal/v1/risk/evaluate",
        json={
            "house_id": "house-finish",
            "flock_age_days": 38,
            "sensor_values": [
                {
                    "metric": "TEMPERATURE",
                    "value": 28.5,
                    "unit": "Cel",
                    "measured_at": now,
                    "quality": "GOOD",
                    "threshold_config": finishing_cfg,
                }
            ],
        },
    )
    assert hot_resp.status_code == 200
    hot_codes = {r["action_code"] for r in hot_resp.json()["result"]["recommendations"]}
    assert "INCREASE_VENTILATION" in hot_codes
    assert hot_resp.json()["warnings"] == []


def test_fallback_warning_includes_threshold_version_and_source() -> None:
    """When house threshold_config is omitted, fallback warning cites version and source."""
    from app.core.config import settings

    now = datetime.now(UTC).isoformat()
    resp = client.post(
        "/internal/v1/risk/evaluate",
        json={
            "house_id": "house-fallback",
            "sensor_values": [
                {
                    "metric": "TEMPERATURE",
                    "value": 34.0,
                    "unit": "Cel",
                    "measured_at": now,
                    "quality": "GOOD",
                }
            ],
        },
    )
    assert resp.status_code == 200
    warnings = resp.json()["warnings"]
    fallback_warnings = [w for w in warnings if w["code"] == "FALLBACK_THRESHOLDS_USED"]
    assert len(fallback_warnings) == 1
    assert settings.fallback_threshold_version in fallback_warnings[0]["message"]
    assert "DEC-016" in fallback_warnings[0]["message"]
