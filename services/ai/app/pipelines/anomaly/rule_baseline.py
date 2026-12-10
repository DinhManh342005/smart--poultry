"""Rule-based and statistical anomaly detection - pure functions."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import numpy as np
from scipy import stats

from app.core.logging import get_logger
from app.schemas.timeseries import AnomalyFlag, TelemetryPoint

logger = get_logger("anomaly")


def detect_anomaly_statistical(
    series: list[TelemetryPoint],
    sensitivity: float = 0.95,
    min_points: int = 10,
) -> tuple[float, list[AnomalyFlag], dict[str, Any]]:
    """
    Statistical anomaly detection using robust median/IQR + z-score bounds.

    Excludes BAD quality readings from baseline distribution estimation and flags
    them explicitly as data-quality anomalies (AI_SPECIFICATION.md §6).
    """
    if len(series) < min_points:
        msg = f"Need at least {min_points} points, got {len(series)}"
        raise ValueError(msg)

    clean_values = np.array(
        [p.value for p in series if p.quality != "BAD"],
        dtype=float,
    )
    if len(clean_values) < max(3, min_points // 2):
        clean_values = np.array([p.value for p in series], dtype=float)

    mean_val = float(np.mean(clean_values))
    std_val = float(np.std(clean_values))
    median_val = float(np.median(clean_values))
    q1, q3 = (float(x) for x in np.percentile(clean_values, [25, 75]))
    iqr = q3 - q1

    # Robust MAD-based sigma prevents heavy outliers from inflating std_val
    mad = float(np.median(np.abs(clean_values - median_val)))
    robust_sigma = max(1.4826 * mad, 0.25 * std_val, 1e-3)

    z_threshold = float(stats.norm.ppf((1.0 + sensitivity) / 2.0))
    iqr_scale = max(1.5, z_threshold * 0.75)

    iqr_lower = q1 - iqr_scale * iqr if iqr > 0 else median_val - z_threshold * robust_sigma
    iqr_upper = q3 + iqr_scale * iqr if iqr > 0 else median_val + z_threshold * robust_sigma
    z_lower = median_val - z_threshold * robust_sigma
    z_upper = median_val + z_threshold * robust_sigma

    # Use outer envelope of robust z-score and IQR to reduce false alerts on gentle daily cycles
    lower_bound = min(iqr_lower, z_lower)
    upper_bound = max(iqr_upper, z_upper)

    flags: list[AnomalyFlag] = []
    anomaly_scores: list[float] = []

    for point in series:
        if point.quality == "BAD":
            anomaly_scores.append(0.85)
            flags.append(
                AnomalyFlag(
                    timestamp=point.measured_at,
                    value=point.value,
                    expected_range=[round(lower_bound, 4), round(upper_bound, 4)],
                    anomaly_score=0.85,
                    severity="HIGH",
                    rule_triggered="sensor_quality_bad",
                )
            )
            continue

        value = float(point.value)
        if value < lower_bound or value > upper_bound:
            distance = (
                (lower_bound - value) / robust_sigma
                if value < lower_bound
                else (value - upper_bound) / robust_sigma
            )
            score = float(min(1.0, max(0.1, distance / 5.0)))
            anomaly_scores.append(score)
            severity = "HIGH" if score > 0.7 else "MEDIUM" if score > 0.4 else "LOW"
            flags.append(
                AnomalyFlag(
                    timestamp=point.measured_at,
                    value=value,
                    expected_range=[round(lower_bound, 4), round(upper_bound, 4)],
                    anomaly_score=score,
                    severity=severity,
                    rule_triggered="statistical_zscore_iqr",
                )
            )
        else:
            anomaly_scores.append(0.0)

    overall_score = max(anomaly_scores) if anomaly_scores else 0.0

    evidence: dict[str, Any] = {
        "method": "statistical_zscore_iqr",
        "sensitivity": sensitivity,
        "sample_size": len(series),
        "statistics": {
            "mean": mean_val,
            "std": std_val,
            "median": median_val,
            "robust_sigma": robust_sigma,
            "q1": q1,
            "q3": q3,
            "iqr": iqr,
        },
        "bounds": {
            "lower": lower_bound,
            "upper": upper_bound,
            "z_threshold": z_threshold,
        },
        "anomaly_count": len(flags),
        "anomaly_rate": len(flags) / len(series),
    }

    return overall_score, flags, evidence


def detect_anomaly_rate_of_change(
    series: list[TelemetryPoint],
    max_rate_per_minute: float,
) -> list[AnomalyFlag]:
    """Detect anomalies based on sudden rate of change."""
    if len(series) < 2:
        return []

    flags: list[AnomalyFlag] = []
    for idx in range(1, len(series)):
        prev = series[idx - 1]
        curr = series[idx]
        if prev.quality == "BAD" or curr.quality == "BAD":
            continue

        dt_minutes = (curr.measured_at - prev.measured_at).total_seconds() / 60.0
        if dt_minutes <= 0:
            continue

        rate = abs(curr.value - prev.value) / dt_minutes
        if rate > max_rate_per_minute:
            delta = max_rate_per_minute * dt_minutes
            flags.append(
                AnomalyFlag(
                    timestamp=curr.measured_at,
                    value=curr.value,
                    expected_range=[round(prev.value - delta, 4), round(prev.value + delta, 4)],
                    anomaly_score=float(min(1.0, rate / (max_rate_per_minute * 2.0))),
                    severity="HIGH" if rate > max_rate_per_minute * 2.0 else "MEDIUM",
                    rule_triggered="rate_of_change",
                )
            )

    return flags


def detect_missing_stale_data(
    series: list[TelemetryPoint],
    max_gap_minutes: int = 10,
    max_age_minutes: int = 5,
    reference_now: datetime | None = None,
) -> list[AnomalyFlag]:
    """Detect missing gaps or stale latest telemetry reading."""
    if not series:
        return []

    flags: list[AnomalyFlag] = []
    latest = series[-1].measured_at

    if reference_now is not None:
        now = reference_now
    elif latest.tzinfo is not None:
        now = datetime.now(UTC)
    else:
        now = datetime.now(UTC).replace(tzinfo=None)

    age_minutes = (now - latest).total_seconds() / 60.0
    if age_minutes > max_age_minutes:
        flags.append(
            AnomalyFlag(
                timestamp=latest,
                value=series[-1].value,
                expected_range=[series[-1].value, series[-1].value],
                anomaly_score=0.8,
                severity="HIGH",
                rule_triggered="stale_data",
            )
        )

    for idx in range(1, len(series)):
        gap = (series[idx].measured_at - series[idx - 1].measured_at).total_seconds() / 60.0
        if gap > max_gap_minutes:
            flags.append(
                AnomalyFlag(
                    timestamp=series[idx].measured_at,
                    value=series[idx].value,
                    expected_range=[series[idx - 1].value, series[idx].value],
                    anomaly_score=0.6,
                    severity="MEDIUM",
                    rule_triggered="data_gap",
                )
            )

    return flags
