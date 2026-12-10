"""Unit and API tests for Time-Series Anomaly Detection and Chronos-Bolt Forecasting."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

import torch
from fastapi.testclient import TestClient

from app.main import app
from app.pipelines.anomaly.rule_baseline import (
    detect_anomaly_rate_of_change,
    detect_anomaly_statistical,
    detect_missing_stale_data,
)
from app.pipelines.anomaly.statistical import detect_anomaly_isolation_forest
from app.pipelines.forecasting.chronos_bolt import (
    chronos_bolt_forecast,
    detect_anomaly_chronos_residual,
)
from app.pipelines.forecasting.persistence import select_best_baseline
from app.schemas.timeseries import TelemetryPoint
from app.services.model_registry import model_registry

if TYPE_CHECKING:
    import pytest

client = TestClient(app)


class _FakeChronosPipeline:
    """Deterministic stub mimicking `ChronosBoltPipeline.predict_quantiles`."""

    def predict_quantiles(
        self,
        inputs: torch.Tensor,
        prediction_length: int = 10,
        quantile_levels: list[float] | None = None,
    ) -> tuple[torch.Tensor, torch.Tensor]:
        _ = quantile_levels
        last_val = float(inputs[-1].item())
        slope = float((inputs[-1] - inputs[-2]).item()) if len(inputs) >= 2 else 0.0
        q_rows: list[list[float]] = []
        means: list[float] = []
        for step in range(1, prediction_length + 1):
            center = last_val + slope * step
            q_rows.append([center - 0.4, center, center + 0.4])
            means.append(center)
        q_tensor = torch.tensor([q_rows], dtype=torch.float32)
        m_tensor = torch.tensor([means], dtype=torch.float32)
        return q_tensor, m_tensor


def _build_series(n: int = 40, base: float = 28.0, slope: float = 0.05) -> list[TelemetryPoint]:
    now = datetime.now(UTC)
    start = now - timedelta(minutes=n)
    return [
        TelemetryPoint(
            measured_at=start + timedelta(minutes=i),
            value=round(base + slope * i, 3),
            quality="GOOD",
        )
        for i in range(n)
    ]


def test_statistical_and_isolation_forest_anomaly_pipelines() -> None:
    """Statistical, rate-of-change, stale/gap, and Isolation Forest flags validate cleanly."""
    series = _build_series(30, base=28.0, slope=0.01)
    # Inject sudden spike + BAD quality reading
    series[15] = TelemetryPoint(
        measured_at=series[15].measured_at,
        value=42.5,
        quality="GOOD",
    )
    series[20] = TelemetryPoint(
        measured_at=series[20].measured_at,
        value=-99.0,
        quality="BAD",
    )

    score, flags, evidence = detect_anomaly_statistical(series, sensitivity=0.98)
    assert score > 0.5
    rules = {f.rule_triggered for f in flags}
    assert "statistical_zscore_iqr" in rules
    assert "sensor_quality_bad" in rules
    assert evidence["sample_size"] == 30

    roc_flags = detect_anomaly_rate_of_change(series, max_rate_per_minute=2.0)
    assert len(roc_flags) >= 1

    if_score, if_flags, _ = detect_anomaly_isolation_forest(series, contamination=0.1)
    assert if_score >= 0.0
    for flag in if_flags:
        assert len(flag.expected_range) == 2

    stale_series = _build_series(5)
    gap_time = stale_series[-1].measured_at - timedelta(minutes=30)
    stale_flags = detect_missing_stale_data(
        [TelemetryPoint(measured_at=gap_time, value=28.0)],
        max_age_minutes=5,
    )
    assert any(f.rule_triggered == "stale_data" for f in stale_flags)


def test_chronos_forecast_and_residual_anomaly_stubs() -> None:
    """Chronos wrapper returns quantiles uncertainty and detects tail spikes."""
    fake_pipe = _FakeChronosPipeline()
    history = _build_series(40, base=26.0, slope=0.05)

    fc = chronos_bolt_forecast(fake_pipe, history, horizon_minutes=10, sampling_interval_min=1)
    assert len(fc) == 10
    assert fc[0].horizon_seconds == 60
    assert fc[0].uncertainty is not None and fc[0].uncertainty > 0.0

    # Inject huge spike in tail for residual anomaly check
    spiked = list(history)
    spiked[-2] = TelemetryPoint(
        measured_at=spiked[-2].measured_at,
        value=45.0,
        quality="GOOD",
    )
    res_score, res_flags, res_ev = detect_anomaly_chronos_residual(fake_pipe, spiked, 0.95)
    assert res_ev["available"] is True
    assert res_score > 0.3
    assert any(f.rule_triggered == "chronos_forecast_residual" for f in res_flags)


def test_select_best_baseline_returns_valid_3_tuple() -> None:
    """`select_best_baseline` returns (forecasts, best_name, metrics_dict)."""
    history = _build_series(35, base=27.0, slope=0.02)
    forecasts, method_name, metrics = select_best_baseline(history, horizon_minutes=10)
    assert len(forecasts) == 10
    assert method_name in {"persistence", "moving_average", "exponential_smoothing"}
    assert "persistence" in metrics


def test_timeseries_endpoints_via_http(monkeypatch: pytest.MonkeyPatch) -> None:
    """`/internal/v1/timeseries/forecast` and `/anomaly` succeed with Chronos stub."""
    monkeypatch.setattr(model_registry, "get_chronos", _FakeChronosPipeline)
    history_payload: list[dict[str, Any]] = [
        {"measured_at": p.measured_at.isoformat(), "value": p.value, "quality": "GOOD"}
        for p in _build_series(40, base=27.5, slope=0.04)
    ]

    fc_resp = client.post(
        "/internal/v1/timeseries/forecast",
        json={
            "house_id": "house-01",
            "metric": "TEMPERATURE",
            "horizon_minutes": 10,
            "history": history_payload,
        },
    )
    assert fc_resp.status_code == 200
    fc_body = fc_resp.json()
    assert fc_body["model_name"] == "chronos_bolt_tiny"
    assert len(fc_body["result"]["forecasts"]) == 10
    assert fc_body["result"]["baseline_comparison"]["selected_model"] == "chronos_bolt_tiny"

    # Inject spike for anomaly endpoint
    history_payload[-1]["value"] = 41.0
    an_resp = client.post(
        "/internal/v1/timeseries/anomaly",
        json={
            "house_id": "house-01",
            "metric": "TEMPERATURE",
            "series": history_payload,
            "sensitivity": 0.95,
        },
    )
    assert an_resp.status_code == 200
    an_body = an_resp.json()
    assert an_body["result"]["anomaly_score"] > 0.3
    assert len(an_body["result"]["flags"]) >= 1
