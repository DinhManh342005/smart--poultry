#!/usr/bin/env python
"""Anomaly detection evaluation script - Precision, Recall, F1, false alert rate."""

import argparse
import json
from pathlib import Path
from typing import List, Dict, Tuple
import numpy as np
import pandas as pd
from datetime import datetime, timedelta

from app.pipelines.anomaly.rule_baseline import (
    detect_anomaly_statistical,
    detect_anomaly_rate_of_change,
    detect_missing_stale_data,
)
from app.schemas.timeseries import TelemetryPoint, AnomalyFlag
from app.core.logging import setup_logging

logger = setup_logging()


def load_anomaly_data(data_dir: Path, metric: str) -> Tuple[List[TelemetryPoint], List[Dict]]:
    """Load time series data with anomaly labels."""
    # Load series
    csv_files = list(data_dir.glob(f"*{metric}*.csv"))
    if not csv_files:
        raise FileNotFoundError(f"No CSV file for {metric} in {data_dir}")

    df = pd.read_csv(csv_files[0])
    if "timestamp" not in df.columns or "value" not in df.columns:
        raise ValueError("CSV must have 'timestamp' and 'value' columns")

    series = [
        TelemetryPoint(measured_at=pd.to_datetime(row["timestamp"]), value=float(row["value"]))
        for _, row in df.iterrows()
    ]

    # Load labels if available
    labels = []
    label_files = list(data_dir.glob(f"*{metric}*label*.json")) + list(data_dir.glob(f"*{metric}*anomaly*.json"))
    if label_files:
        with open(label_files[0]) as f:
            labels = json.load(f)
        # Expect: [{"start": "ISO", "end": "ISO", "type": "..."}, ...]

    return series, labels


def labels_to_binary(series: List[TelemetryPoint], labels: List[Dict]) -> np.ndarray:
    """Convert label intervals to binary array (1=anomaly, 0=normal)."""
    binary = np.zeros(len(series), dtype=int)
    timestamps = [p.measured_at for p in series]

    for label in labels:
        start = pd.to_datetime(label["start"])
        end = pd.to_datetime(label.get("end", start))
        for i, ts in enumerate(timestamps):
            if start <= ts <= end:
                binary[i] = 1

    return binary


def flags_to_binary(series: List[TelemetryPoint], flags: List[AnomalyFlag], tolerance_minutes: int = 5) -> np.ndarray:
    """Convert anomaly flags to binary array with tolerance window."""
    binary = np.zeros(len(series), dtype=int)
    timestamps = [p.measured_at for p in series]

    for flag in flags:
        flag_time = flag.timestamp
        window_start = flag_time - timedelta(minutes=tolerance_minutes)
        window_end = flag_time + timedelta(minutes=tolerance_minutes)

        for i, ts in enumerate(timestamps):
            if window_start <= ts <= window_end:
                binary[i] = 1

    return binary


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict:
    """Compute Precision, Recall, F1, False Alert Rate."""
    tp = np.sum((y_true == 1) & (y_pred == 1))
    fp = np.sum((y_true == 0) & (y_pred == 1))
    fn = np.sum((y_true == 1) & (y_pred == 0))
    tn = np.sum((y_true == 0) & (y_pred == 0))

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    false_alert_rate = fp / (fp + tn) if (fp + tn) > 0 else 0.0

    return {
        "precision": float(precision),
        "recall": float(recall),
        "f1": float(f1),
        "false_alert_rate": float(false_alert_rate),
        "true_positives": int(tp),
        "false_positives": int(fp),
        "false_negatives": int(fn),
        "true_negatives": int(tn),
        "total_anomalies": int(np.sum(y_true)),
        "total_predicted": int(np.sum(y_pred)),
    }


def detection_delay(y_true: np.ndarray, y_pred: np.ndarray, timestamps: List[datetime]) -> Dict:
    """Compute average detection delay for true positives."""
    # Find contiguous anomaly segments in ground truth
    delays = []
    i = 0
    while i < len(y_true):
        if y_true[i] == 1:
            # Start of anomaly segment
            seg_start = i
            while i < len(y_true) and y_true[i] == 1:
                i += 1
            seg_end = i - 1

            # Find first prediction in this segment
            pred_in_seg = np.where(y_pred[seg_start:seg_end+1] == 1)[0]
            if len(pred_in_seg) > 0:
                first_pred = pred_in_seg[0]
                delay_minutes = (timestamps[seg_start + first_pred] - timestamps[seg_start]).total_seconds() / 60
                delays.append(delay_minutes)
        else:
            i += 1

    return {
        "mean_delay_minutes": float(np.mean(delays)) if delays else None,
        "median_delay_minutes": float(np.median(delays)) if delays else None,
        "max_delay_minutes": float(np.max(delays)) if delays else None,
        "detected_segments": len(delays),
        "total_segments": len(delays) + sum(1 for i in range(len(y_true)) if y_true[i] == 1 and (i == 0 or y_true[i-1] == 0) and not any(y_pred[max(0,i-5):i+1])),
    }


def threshold_sweep(series: List[TelemetryPoint], labels: List[Dict]) -> Dict:
    """Sweep sensitivity threshold to find optimal operating point."""
    sensitivities = [0.80, 0.85, 0.90, 0.95, 0.975, 0.99]
    results = []

    y_true = labels_to_binary(series, labels)

    for sens in sensitivities:
        try:
            score, flags, _ = detect_anomaly_statistical(series, sensitivity=sens)
            y_pred = flags_to_binary(series, flags)
            metrics = compute_metrics(y_true, y_pred)
            metrics["sensitivity"] = sens
            results.append(metrics)
        except Exception as e:
            logger.warning(f"Sensitivity {sens} failed: {e}")

    # Find best F1
    best = max(results, key=lambda x: x["f1"]) if results else None

    return {
        "sweep": results,
        "best_f1": best,
    }


def main():
    parser = argparse.ArgumentParser(description="Evaluate anomaly detection")
    parser.add_argument("--data-dir", type=Path, required=True, help="Directory with labeled time series data")
    parser.add_argument("--metric", type=str, default="TEMPERATURE", help="Metric to evaluate")
    parser.add_argument("--output", type=Path, required=True, help="Output JSON file")
    parser.add_argument("--sensitivity", type=float, default=0.95, help="Detection sensitivity")
    args = parser.parse_args()

    # Load data
    series, labels = load_anomaly_data(args.data_dir, args.metric)
    logger.info(f"Loaded {len(series)} points for {args.metric}, {len(labels)} labeled anomalies")

    if not labels:
        logger.warning("No labels found - running without ground truth evaluation")
        # Still run detection for inspection
        score, flags, evidence = detect_anomaly_statistical(series, sensitivity=args.sensitivity)
        result = {
            "metric": args.metric,
            "data_points": len(series),
            "anomaly_score": score,
            "num_flags": len(flags),
            "flags": [
                {
                    "timestamp": f.timestamp.isoformat(),
                    "value": f.value,
                    "expected_range": f.expected_range,
                    "anomaly_score": f.anomaly_score,
                    "severity": f.severity,
                    "rule": f.rule_triggered,
                }
                for f in flags
            ],
            "evidence": evidence,
        }
    else:
        # Full evaluation
        y_true = labels_to_binary(series, labels)
        timestamps = [p.measured_at for p in series]

        # Statistical baseline at specified sensitivity
        score, flags, evidence = detect_anomaly_statistical(series, sensitivity=args.sensitivity)
        y_pred = flags_to_binary(series, flags)

        metrics = compute_metrics(y_true, y_pred)
        delay = detection_delay(y_true, y_pred, timestamps)

        # Rate of change (for temperature)
        roc_flags = []
        if args.metric == "TEMPERATURE":
            roc_flags = detect_anomaly_rate_of_change(series, max_rate_per_minute=2.0)
            roc_pred = flags_to_binary(series, roc_flags)
            roc_metrics = compute_metrics(y_true, roc_pred)
        else:
            roc_metrics = None

        # Missing/stale
        missing_flags = detect_missing_stale_data(series)
        missing_pred = flags_to_binary(series, missing_flags)
        missing_metrics = compute_metrics(y_true, missing_pred)

        # Threshold sweep
        sweep = threshold_sweep(series, labels)

        result = {
            "metric": args.metric,
            "data_points": len(series),
            "labeled_anomalies": int(np.sum(y_true)),
            "statistical_baseline": {
                "sensitivity": args.sensitivity,
                "metrics": metrics,
                "detection_delay": delay,
                "num_flags": len(flags),
            },
            "rate_of_change": roc_metrics,
            "missing_stale": missing_metrics,
            "threshold_sweep": sweep,
            "evidence": evidence,
        }

    # Save
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with open(args.output, "w") as f:
        json.dump(result, f, indent=2)

    logger.info(f"Results saved to {args.output}")
    if labels:
        m = result["statistical_baseline"]["metrics"]
        logger.info(f"Precision: {m['precision']:.4f}, Recall: {m['recall']:.4f}, F1: {m['f1']:.4f}")
        logger.info(f"False Alert Rate: {m['false_alert_rate']:.4f}")
        if result["statistical_baseline"]["detection_delay"]["mean_delay_minutes"]:
            logger.info(f"Mean Detection Delay: {result['statistical_baseline']['detection_delay']['mean_delay_minutes']:.1f} min")


if __name__ == "__main__":
    main()