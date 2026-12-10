#!/usr/bin/env python3
"""Anomaly detection evaluation script - Precision, Recall, F1, false alert rate, and delay."""

from __future__ import annotations

import argparse
import json
from datetime import timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any

import numpy as np
import pandas as pd

from app.core.logging import setup_logging
from app.pipelines.anomaly.rule_baseline import (
    detect_anomaly_rate_of_change,
    detect_anomaly_statistical,
)
from app.pipelines.forecasting.chronos_bolt import detect_anomaly_chronos_residual
from app.schemas.timeseries import AnomalyFlag, TelemetryPoint
from app.services.model_registry import model_registry

if TYPE_CHECKING:
    from datetime import datetime

logger = setup_logging()


def load_anomaly_data(
    data_dir: Path,
    metric: str,
) -> tuple[list[TelemetryPoint], np.ndarray]:
    """Load labeled time-series data from standardized CSV (+ optional JSON intervals)."""
    candidates = sorted(data_dir.glob(f"*{metric}*anomaly*.csv")) or sorted(
        data_dir.glob(f"*{metric}*.csv")
    )
    if not candidates:
        msg = f"No anomaly CSV file found for metric '{metric}' in {data_dir}"
        raise FileNotFoundError(msg)

    df = pd.read_csv(candidates[0])
    if "timestamp" not in df.columns or "value" not in df.columns:
        msg = f"CSV {candidates[0]} must contain 'timestamp' and 'value' columns"
        raise ValueError(msg)

    series = [
        TelemetryPoint(
            measured_at=pd.to_datetime(row["timestamp"], utc=True).to_pydatetime(),
            value=float(row["value"]),
        )
        for _, row in df.iterrows()
    ]

    if "is_anomaly" in df.columns:
        y_true = df["is_anomaly"].astype(int).to_numpy()
        return series, y_true

    y_true = np.zeros(len(series), dtype=int)
    label_files = sorted(data_dir.glob(f"*{metric}*label*.json"))
    if label_files:
        intervals = json.loads(label_files[0].read_text(encoding="utf-8"))
        timestamps = [p.measured_at for p in series]
        for interval in intervals:
            start = pd.to_datetime(interval["start"], utc=True).to_pydatetime()
            end = pd.to_datetime(interval.get("end", interval["start"]), utc=True).to_pydatetime()
            for idx, ts in enumerate(timestamps):
                if start <= ts <= end:
                    y_true[idx] = 1

    return series, y_true


def flags_to_binary(
    series: list[TelemetryPoint],
    flags: list[AnomalyFlag],
    tolerance_minutes: int = 2,
) -> np.ndarray:
    """Convert flagged timestamps into a binary prediction mask with small tolerance."""
    binary = np.zeros(len(series), dtype=int)
    timestamps = [p.measured_at for p in series]

    for flag in flags:
        win_start = flag.timestamp - timedelta(minutes=tolerance_minutes)
        win_end = flag.timestamp + timedelta(minutes=tolerance_minutes)
        for idx, ts in enumerate(timestamps):
            if win_start <= ts <= win_end:
                binary[idx] = 1

    return binary


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, Any]:
    """Compute Precision, Recall, F1, and False Alert Rate."""
    tp = int(np.sum((y_true == 1) & (y_pred == 1)))
    fp = int(np.sum((y_true == 0) & (y_pred == 1)))
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))
    tn = int(np.sum((y_true == 0) & (y_pred == 0)))

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2.0 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    far = fp / (fp + tn) if (fp + tn) > 0 else 0.0

    return {
        "precision": round(float(precision), 4),
        "recall": round(float(recall), 4),
        "f1": round(float(f1), 4),
        "false_alert_rate": round(float(far), 4),
        "true_positives": tp,
        "false_positives": fp,
        "false_negatives": fn,
        "true_negatives": tn,
    }


def detection_delay(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    timestamps: list[datetime],
) -> dict[str, Any]:
    """Compute detection delay (minutes) across contiguous ground-truth anomaly segments."""
    delays: list[float] = []
    total_segments = 0
    idx = 0

    while idx < len(y_true):
        if y_true[idx] == 1:
            total_segments += 1
            seg_start = idx
            while idx < len(y_true) and y_true[idx] == 1:
                idx += 1
            seg_end = idx - 1
            hits = np.where(y_pred[seg_start : seg_end + 1] == 1)[0]
            if len(hits) > 0:
                first_hit = int(hits[0])
                delay_min = (
                    timestamps[seg_start + first_hit] - timestamps[seg_start]
                ).total_seconds() / 60.0
                delays.append(delay_min)
        else:
            idx += 1

    return {
        "mean_delay_minutes": round(float(np.mean(delays)), 3) if delays else None,
        "median_delay_minutes": round(float(np.median(delays)), 3) if delays else None,
        "detected_segments": len(delays),
        "total_segments": total_segments,
    }


def evaluate_rolling_ensemble(
    series: list[TelemetryPoint],
    metric: str,
    sensitivity: float,
    use_chronos: bool = True,
) -> list[AnomalyFlag]:
    """Evaluate causal sliding windows (matching production 120-min lookback behavior)."""
    window_size = 180
    step = 15
    collected: dict[tuple[datetime, str], AnomalyFlag] = {}
    chronos_pipe = model_registry.get_chronos() if use_chronos else None

    for end_idx in range(window_size, len(series) + 1, step):
        window = series[end_idx - window_size : end_idx]
        _, stat_flags, _ = detect_anomaly_statistical(window, sensitivity=sensitivity)
        for flag in stat_flags:
            collected[(flag.timestamp, flag.rule_triggered or "stat")] = flag

        roc_limit = 2.0 if metric == "TEMPERATURE" else 5.0
        for flag in detect_anomaly_rate_of_change(window, max_rate_per_minute=roc_limit):
            collected[(flag.timestamp, flag.rule_triggered or "roc")] = flag

        if chronos_pipe is not None:
            _, ch_flags, _ = detect_anomaly_chronos_residual(
                chronos_pipe,
                window,
                sensitivity=sensitivity,
            )
            for flag in ch_flags:
                collected[(flag.timestamp, flag.rule_triggered or "chronos")] = flag

    return list(collected.values())


def main() -> None:
    """CLI entry point for anomaly evaluation."""
    parser = argparse.ArgumentParser(description="Evaluate sensor anomaly detection")
    parser.add_argument("--data-dir", type=Path, required=True, help="Time-series eval directory")
    parser.add_argument("--metric", type=str, default="TEMPERATURE", help="TEMPERATURE or HUMIDITY")
    parser.add_argument("--output", type=Path, required=True, help="Output JSON file")
    parser.add_argument("--sensitivity", type=float, default=0.99, help="Statistical sensitivity")
    args = parser.parse_args()

    series, y_true = load_anomaly_data(args.data_dir, args.metric)
    timestamps = [p.measured_at for p in series]

    _, global_flags, evidence = detect_anomaly_statistical(series, sensitivity=args.sensitivity)
    global_pred = flags_to_binary(series, global_flags, tolerance_minutes=1)
    global_metrics = compute_metrics(y_true, global_pred)

    ensemble_flags = evaluate_rolling_ensemble(
        series,
        metric=args.metric,
        sensitivity=args.sensitivity,
        use_chronos=True,
    )
    ens_pred = flags_to_binary(series, ensemble_flags, tolerance_minutes=1)
    ens_metrics = compute_metrics(y_true, ens_pred)
    ens_delay = detection_delay(y_true, ens_pred, timestamps)

    sweep_results: list[dict[str, Any]] = []
    for sens in (0.95, 0.98, 0.99, 0.995):
        _, sw_flags, _ = detect_anomaly_statistical(series, sensitivity=sens)
        sw_metrics = compute_metrics(y_true, flags_to_binary(series, sw_flags, tolerance_minutes=1))
        sweep_results.append({"sensitivity": sens, **sw_metrics})

    best_sweep = max(sweep_results, key=lambda item: float(item["f1"]))

    payload: dict[str, Any] = {
        "metric": args.metric,
        "source_type": "SIMULATED",
        "data_points": len(series),
        "labeled_anomaly_points": int(np.sum(y_true)),
        "statistical_baseline": {
            "sensitivity": args.sensitivity,
            "metrics": global_metrics,
        },
        "rolling_chronos_statistical_ensemble": {
            "sensitivity": args.sensitivity,
            "metrics": ens_metrics,
            "detection_delay": ens_delay,
            "num_flags": len(ensemble_flags),
        },
        "threshold_sweep": {
            "candidates": sweep_results,
            "best_f1": best_sweep,
        },
        "summary_statistics": evidence.get("statistics", {}),
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    logger.info(
        f"Saved anomaly evaluation to {args.output}: "
        f"Ensemble F1={ens_metrics['f1']}, Stat Best F1={best_sweep['f1']}"
    )


if __name__ == "__main__":
    main()
