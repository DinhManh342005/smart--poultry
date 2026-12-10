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
