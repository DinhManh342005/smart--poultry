"""Tests for AI Service health, readiness, liveness, and tracing headers."""

from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi.testclient import TestClient

from app.main import app

if TYPE_CHECKING:
    from pytest import MonkeyPatch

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
    assert ready_resp.json()["status"] == "UP"

    live_resp = client.get("/internal/v1/health/live")
    assert live_resp.status_code == 200
    assert live_resp.json() == {"alive": True}


def test_readiness_returns_503_when_model_is_degraded(monkeypatch: MonkeyPatch) -> None:
    """Verify `/internal/v1/health/ready` returns 503 when YOLO weights are unavailable."""
    from app.core.config import settings
    from app.services.model_registry import model_registry

    monkeypatch.setattr(settings, "auto_download_models", False)
    monkeypatch.setattr(model_registry, "_find_local_yolo_path", lambda: None)
    monkeypatch.setitem(model_registry._loaded, "yolo", False)

    ready_resp = client.get("/internal/v1/health/ready")
    assert ready_resp.status_code == 503
    ready_body = ready_resp.json()
    assert ready_body["ready"] is False
    assert ready_body["status"] == "DEGRADED"
    assert ready_body["models"]["yolo"] is False

    health_resp = client.get("/internal/v1/health")
    assert health_resp.status_code == 200
    assert health_resp.json()["status"] == "DEGRADED"


def test_readiness_probe_bypasses_internal_token_middleware(monkeypatch: MonkeyPatch) -> None:
    """Docker/K8s readiness & liveness probes work even when `AI_INTERNAL_TOKEN` is set."""
    from app.core.config import settings

    monkeypatch.setattr(settings, "ai_internal_token", "super-secret-internal-token")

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
