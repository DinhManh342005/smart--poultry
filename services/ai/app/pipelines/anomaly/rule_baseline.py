"""Rule-based and statistical anomaly detection - pure functions."""

from typing import List, Tuple, Optional
from datetime import datetime
import numpy as np
from scipy import stats
import logging

from app.schemas.timeseries import TelemetryPoint, AnomalyFlag
from app.core.logging import get_logger

logger = get_logger("anomaly")


def detect_anomaly_statistical(
    series: List[TelemetryPoint],
    sensitivity: float = 0.95,
    min_points: int = 10,
) -> Tuple[float, List[AnomalyFlag], dict]:
    """
    Statistical anomaly detection using z-score and IQR methods.

    Returns:
        - overall anomaly score (0-1)
        - list of anomaly flags
        - evidence dict
    """
    if len(series) < min_points:
        raise ValueError(f"Need at least {min_points} points, got {len(series)}")

    values = np.array([p.value for p in series])
    timestamps = [p.measured_at for p in series]

    # Basic statistics
    mean_val = np.mean(values)
    std_val = np.std(values)
    median_val = np.median(values)
    q1, q3 = np.percentile(values, [25, 75])
    iqr = q3 - q1

    # Z-score threshold from sensitivity
    z_threshold = stats.norm.ppf((1 + sensitivity) / 2)

    # IQR bounds
    iqr_lower = q1 - 1.5 * iqr
    iqr_upper = q3 + 1.5 * iqr

    # Z-score bounds
    z_lower = mean_val - z_threshold * std_val if std_val > 0 else mean_val
    z_upper = mean_val + z_threshold * std_val if std_val > 0 else mean_val

    # Combined bounds (use more conservative)
    lower_bound = max(iqr_lower, z_lower)
    upper_bound = min(iqr_upper, z_upper)

    flags = []
    anomaly_scores = []

    for i, (point, value) in enumerate(zip(series, values)):
        is_anomaly = value < lower_bound or value > upper_bound

        if is_anomaly:
            # Calculate anomaly score based on distance from bounds
            if value < lower_bound:
                distance = (lower_bound - value) / max(std_val, 1e-6)
            else:
                distance = (value - upper_bound) / max(std_val, 1e-6)

            score = min(1.0, distance / 5.0)  # Normalize
            anomaly_scores.append(score)

            # Determine severity
            if score > 0.7:
                severity = "HIGH"
            elif score > 0.4:
                severity = "MEDIUM"
            else:
                severity = "LOW"

            flags.append(AnomalyFlag(
                timestamp=point.measured_at,
                value=value,
                expected_range=[float(lower_bound), float(upper_bound)],
                anomaly_score=score,
                severity=severity,
                rule_triggered="statistical_zscore_iqr",
            ))
        else:
            anomaly_scores.append(0.0)

    overall_score = max(anomaly_scores) if anomaly_scores else 0.0

    evidence = {
        "method": "statistical_zscore_iqr",
        "sensitivity": sensitivity,
        "sample_size": len(values),
        "statistics": {
            "mean": float(mean_val),
            "std": float(std_val),
            "median": float(median_val),
            "q1": float(q1),
            "q3": float(q3),
            "iqr": float(iqr),
        },
        "bounds": {
            "lower": float(lower_bound),
            "upper": float(upper_bound),
            "z_threshold": float(z_threshold),
        },
        "anomaly_count": len(flags),
        "anomaly_rate": len(flags) / len(values),
    }

    return overall_score, flags, evidence


def detect_anomaly_rate_of_change(
    series: List[TelemetryPoint],
    max_rate_per_minute: float,
) -> List[AnomalyFlag]:
    """Detect anomalies based on rate of change (e.g., temp rising too fast)."""
    if len(series) < 2:
        return []

    flags = []
    for i in range(1, len(series)):
        prev = series[i-1]
        curr = series[i]

        dt_minutes = (curr.measured_at - prev.measured_at).total_seconds() / 60
        if dt_minutes <= 0:
            continue

        rate = abs(curr.value - prev.value) / dt_minutes

        if rate > max_rate_per_minute:
            flags.append(AnomalyFlag(
                timestamp=curr.measured_at,
                value=curr.value,
                expected_range=[prev.value - max_rate_per_minute * dt_minutes,
                               prev.value + max_rate_per_minute * dt_minutes],
                anomaly_score=min(1.0, rate / (max_rate_per_minute * 2)),
                severity="HIGH" if rate > max_rate_per_minute * 2 else "MEDIUM",
                rule_triggered="rate_of_change",
            ))

    return flags


def detect_missing_stale_data(
    series: List[TelemetryPoint],
    max_gap_minutes: int = 10,
    max_age_minutes: int = 5,
) -> List[AnomalyFlag]:
    """Detect missing or stale data points."""
    if not series:
        return []

    flags = []
    # Use same tz as latest point to avoid offset-naive/aware mismatch
    latest = series[-1].measured_at
    if latest.tzinfo is not None:
        from datetime import timezone
        now = datetime.now(timezone.utc)
    else:
        now = datetime.utcnow()

    # Check for stale latest reading
    age_minutes = (now - latest).total_seconds() / 60
    if age_minutes > max_age_minutes:
        flags.append(AnomalyFlag(
            timestamp=latest,
            value=series[-1].value,
            expected_range=[series[-1].value, series[-1].value],
            anomaly_score=0.8,
            severity="HIGH",
            rule_triggered="stale_data",
        ))

    # Check for gaps
    for i in range(1, len(series)):
        gap = (series[i].measured_at - series[i-1].measured_at).total_seconds() / 60
        if gap > max_gap_minutes:
            flags.append(AnomalyFlag(
                timestamp=series[i].measured_at,
                value=series[i].value,
                expected_range=[series[i].value, series[i].value],
                anomaly_score=0.6,
                severity="MEDIUM",
                rule_triggered="data_gap",
            ))

    return flags