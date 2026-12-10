"""Multivariate feature anomaly detection via Isolation Forest."""

from __future__ import annotations

from typing import Any

import numpy as np

from app.core.logging import get_logger
from app.pipelines.anomaly.rule_baseline import detect_anomaly_statistical
from app.schemas.timeseries import AnomalyFlag, TelemetryPoint

logger = get_logger("anomaly_statistical")


def detect_anomaly_isolation_forest(
    series: list[TelemetryPoint],
    contamination: float = 0.05,
) -> tuple[float, list[AnomalyFlag], dict[str, Any]]:
    """Isolation Forest anomaly detection over value, hour-of-day, and rolling statistics."""
    try:
        from sklearn.ensemble import IsolationForest
        from sklearn.preprocessing import StandardScaler
    except ImportError:
        logger.warning("scikit-learn not available, falling back to statistical baseline")
        return detect_anomaly_statistical(series, sensitivity=0.95)

    if len(series) < 20:
        return detect_anomaly_statistical(series, sensitivity=0.95)

    raw_vals = np.array([p.value for p in series], dtype=float)
    values = raw_vals.reshape(-1, 1)
    hours = np.array([p.measured_at.hour for p in series], dtype=float).reshape(-1, 1)

    window = 5
    kernel = np.ones(window, dtype=float) / window
    rolling_mean = np.convolve(raw_vals, kernel, mode="same").reshape(-1, 1)
    rolling_std = np.array(
        [
            float(
                np.std(raw_vals[max(0, i - window // 2) : min(len(raw_vals), i + window // 2 + 1)])
            )
            for i in range(len(raw_vals))
        ],
        dtype=float,
    ).reshape(-1, 1)

    features = np.hstack([values, hours, rolling_mean, rolling_std])
    features_scaled = StandardScaler().fit_transform(features)

    model = IsolationForest(
        contamination=contamination,
        random_state=42,
        n_estimators=100,
    )
    predictions = model.fit_predict(features_scaled)
    scores = model.decision_function(features_scaled)

    global_std = max(float(np.std(raw_vals)), 1e-3)
    flags: list[AnomalyFlag] = []
    anomaly_scores: list[float] = []

    for idx, (point, pred, score) in enumerate(zip(series, predictions, scores, strict=False)):
        is_anomaly = int(pred) == -1
        norm_score = float(min(1.0, max(0.0, (0.5 - float(score)) / 0.5)))
        anomaly_scores.append(norm_score if is_anomaly else 0.0)

        if is_anomaly:
            local_mean = float(rolling_mean[idx, 0])
            local_spread = 2.5 * max(float(rolling_std[idx, 0]), 0.5 * global_std)
            severity = "HIGH" if norm_score > 0.7 else "MEDIUM" if norm_score > 0.4 else "LOW"
            flags.append(
                AnomalyFlag(
                    timestamp=point.measured_at,
                    value=point.value,
                    expected_range=[
                        round(local_mean - local_spread, 4),
                        round(local_mean + local_spread, 4),
                    ],
                    anomaly_score=norm_score,
                    severity=severity,
                    rule_triggered="isolation_forest",
                )
            )

    overall_score = max(anomaly_scores) if anomaly_scores else 0.0
    evidence: dict[str, Any] = {
        "method": "isolation_forest",
        "contamination": contamination,
        "sample_size": len(series),
        "n_estimators": 100,
        "anomaly_count": len(flags),
        "anomaly_rate": len(flags) / len(series),
        "features": ["value", "hour_of_day", "rolling_mean_5", "rolling_std_5"],
    }
    return overall_score, flags, evidence
