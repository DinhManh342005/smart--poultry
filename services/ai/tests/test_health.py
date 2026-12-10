"""Tests for AI Service health, readiness, liveness, and tracing headers."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_returns_up_and_pipeline_map() -> None:
    """Verify `/internal/v1/health` returns UP and 4 pipeline readiness flags."""
    response = client.get("/internal/v1/health", headers={"X-Request-ID": "req-health-1"})
    assert response.status_code == 200
    assert response.headers["X-Request-ID"] == "req-health-1"

    body = response.json()
    assert body["status"] == "UP"
    assert body["service"] == "ai-service"
    assert set(body["models_loaded"].keys()) == {"yolo", "anomaly", "forecast", "risk"}


def test_readiness_and_liveness_probes() -> None:
    """Verify readiness and liveness endpoints return expected payloads."""
    ready_resp = client.get("/internal/v1/health/ready")
    assert ready_resp.status_code == 200
    assert ready_resp.json()["ready"] is True

    live_resp = client.get("/internal/v1/health/live")
    assert live_resp.status_code == 200
    assert live_resp.json() == {"alive": True}


def test_root_lists_internal_endpoints() -> None:
    """Verify `/` documents internal endpoint catalogue."""
    resp = client.get("/")
    assert resp.status_code == 200
    endpoints = resp.json()["endpoints"]
    assert endpoints["vision"] == "/internal/v1/vision/detect"
    assert endpoints["forecast"] == "/internal/v1/timeseries/forecast"
