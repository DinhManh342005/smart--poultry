"""Tests for X-AI-Internal-Token middleware and presigned HTTP media downloads."""

from __future__ import annotations

import asyncio
import base64
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.errors import MediaProcessingError
from app.main import app
from app.pipelines.vision.frame_sampler import sample_frames

_ONE_PIXEL_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


def test_internal_token_middleware_enforces_auth_when_configured(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """When AI_INTERNAL_TOKEN is set, /internal/v1/* requires it except /health."""
    monkeypatch.setattr(settings, "ai_internal_token", "secret-tunnel-token")
    client = TestClient(app)

    health_resp = client.get("/internal/v1/health")
    assert health_resp.status_code == 200

    risk_payload = {
        "house_id": "house-auth-test",
        "sensor_values": [
            {
                "metric": "TEMPERATURE",
                "value": 28.0,
                "unit": "CEL",
                "measured_at": "2026-12-14T00:00:00Z",
                "quality": "GOOD",
            }
        ],
    }

    missing_resp = client.post("/internal/v1/risk/evaluate", json=risk_payload)
    assert missing_resp.status_code == 401
    assert missing_resp.json()["error_code"] == "UNAUTHORIZED"

    wrong_resp = client.post(
        "/internal/v1/risk/evaluate",
        json=risk_payload,
        headers={"X-AI-Internal-Token": "wrong-token"},
    )
    assert wrong_resp.status_code == 401

    ok_resp = client.post(
        "/internal/v1/risk/evaluate",
        json=risk_payload,
        headers={"X-AI-Internal-Token": "secret-tunnel-token"},
    )
    assert ok_resp.status_code == 200


def test_sample_frames_downloads_presigned_http_image_and_handles_expired_url() -> None:
    """Presigned HTTP URL downloads image cleanly; 403 error never leaks query signature."""

    class _Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if self.path.startswith("/media/valid/original.png"):
                self.send_response(200)
                self.send_header("Content-Type", "image/png")
                self.send_header("Content-Length", str(len(_ONE_PIXEL_PNG)))
                self.end_headers()
                self.wfile.write(_ONE_PIXEL_PNG)
            else:
                self.send_response(403)
                self.end_headers()

        def log_message(self, format: str, *args: object) -> None:
            return

    server = HTTPServer(("127.0.0.1", 0), _Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        valid_url = (
            f"http://127.0.0.1:{port}/media/valid/original.png?X-Amz-Signature=supersecret123"
        )
        frames, duration = asyncio.run(sample_frames(valid_url))
        assert len(frames) == 1
        assert duration is None
        assert frames[0][0].shape[0] == 1
        assert frames[0][0].shape[1] == 1

        expired_url = (
            f"http://127.0.0.1:{port}/media/expired/original.png?X-Amz-Signature=supersecret123"
        )
        with pytest.raises(MediaProcessingError) as exc_info:
            asyncio.run(sample_frames(expired_url))
        assert "HTTP 403" in str(exc_info.value)
        assert "supersecret123" not in str(exc_info.value)
    finally:
        server.shutdown()
        server.server_close()
