"""Statistical anomaly detection - isolation forest and advanced methods."""

from typing import List, Tuple
from datetime import datetime
import numpy as np
import logging

from app.schemas.timeseries import TelemetryPoint, AnomalyFlag
from app.core.logging import get_logger

logger = get_logger("anomaly_statistical")


def detect_anomaly_isolation_forest(
    series: List[TelemetryPoint],
    contamination: float = 0.1,
) -> Tuple[float, List[AnomalyFlag], dict]:
    """
    Isolation Forest anomaly detection for multivariate/time-series data.

    Requires: pip install scikit-learn
    """
    try:
        from sklearn.ensemble import IsolationForest
        from sklearn.preprocessing import StandardScaler
    except ImportError:
        logger.warning("scikit-learn not available, falling back to statistical")
        from app.pipelines.anomaly.rule_baseline import detect_anomaly_statistical
        return detect_anomaly_statistical(series, sensitivity=0.95)

    if len(series) < 20:
        logger.warning("Insufficient data for Isolation Forest, using statistical baseline")
        from app.pipelines.anomaly.rule_baseline import detect_anomaly_statistical
        return detect_anomaly_statistical(series, sensitivity=0.95)

    # Prepare features: value, hour_of_day, rolling stats
    values = np.array([p.value for p in series]).reshape(-1, 1)
    hours = np.array([p.measured_at.hour for p in series]).reshape(-1, 1)

    # Rolling mean/std (window=5)
    window = 5
    rolling_mean = np.convolve(values.flatten(), np.ones(window)/window, mode='same').reshape(-1, 1)
    rolling_std = np.array([
        np.std(values[max(0,i-window//2):min(len(values),i+window//2+1)])
        for i in range(len(values))
    ]).reshape(-1, 1)

    features = np.hstack([values, hours, rolling_mean, rolling_std])

    # Scale
    scaler = StandardScaler()
    features_scaled = scaler.fit_transform(features)

    # Fit Isolation Forest
    model = IsolationForest(
        contamination=contamination,
        random_state=42,
        n_estimators=100,
    )
    predictions = model.fit_predict(features_scaled)
    scores = model.decision_function(features_scaled)

    # Convert to anomaly flags (predictions: 1=normal, -1=anomaly)
    flags = []
    anomaly_scores = []

    for i, (point, pred, score) in enumerate(zip(series, predictions, scores)):
        is_anomaly = pred == -1
        # Normalize score to 0-1 (more negative = more anomalous)
        norm_score = min(1.0, max(0.0, (0.5 - score) / 0.5))
        anomaly_scores.append(norm_score if is_anomaly else 0.0)

        if is_anomaly:
            severity = "HIGH" if norm_score > 0.7 else "MEDIUM" if norm_score > 0.4 else "LOW"
            flags.append(AnomalyFlag(
                timestamp=point.measured_at,
                value=point.value,
                expected_range=[],  # No simple bounds for IF
                anomaly_score=norm_score,
                severity=severity,
                rule_triggered="isolation_forest",
            ))

    overall_score = max(anomaly_scores) if anomaly_scores else 0.0

    evidence = {
        "method": "isolation_forest",
        "contamination": contamination,
        "sample_size": len(series),
        "n_estimators": 100,
        "anomaly_count": len(flags),
        "anomaly_rate": len(flags) / len(series),
        "feature_importance": "value, hour, rolling_mean, rolling_std",
    }

    return overall_score, flags, evidence