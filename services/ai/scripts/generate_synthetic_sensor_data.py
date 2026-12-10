#!/usr/bin/env python3
"""Generate reproducible synthetic poultry sensor telemetry for anomaly & forecast evaluation."""

from __future__ import annotations

import argparse
import json
import random
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

DEFAULT_OUTPUT_DIR = Path(__file__).resolve().parents[1] / "artifacts" / "eval_data" / "timeseries"


def generate_normal_sensor_data(
    num_days: int = 3,
    interval_min: int = 1,
    seed: int = 42,
) -> tuple[list[str], list[float], list[float]]:
    """Generate realistic broiler house temperature & humidity daily cycles (UTC)."""
    rng = np.random.default_rng(seed)
    points_per_day = 24 * 60 // interval_min
    total_points = num_days * points_per_day

    base_start = datetime(2026, 12, 1, 0, 0, tzinfo=UTC)
    timestamps: list[str] = []
    temps: list[float] = []
    humids: list[float] = []

    for idx in range(total_points):
        ts = base_start + timedelta(minutes=idx * interval_min)
        timestamps.append(ts.isoformat())

        hour = ts.hour + ts.minute / 60.0
        daily_temp = 27.5 + 3.5 * np.sin(2.0 * np.pi * (hour - 8.0) / 24.0)
        temp_val = float(daily_temp + rng.normal(0.0, 0.25))
        temps.append(round(temp_val, 3))

        daily_humid = 68.0 - 8.0 * np.sin(2.0 * np.pi * (hour - 8.0) / 24.0)
        hum_val = float(np.clip(daily_humid + rng.normal(0.0, 0.9), 35.0, 95.0))
        humids.append(round(hum_val, 3))

    return timestamps, temps, humids


def inject_anomalies(
    timestamps: list[str],
    values: list[float],
    anomaly_rate: float = 0.015,
    seed: int = 42,
    spike_delta: tuple[float, float] = (7.0, 12.0),
) -> tuple[list[float], list[int], list[dict[str, Any]]]:
    """Inject realistic spike, rapid-drift, and dropout anomalies with ground-truth intervals."""
    py_rng = random.Random(seed)
    out_vals = list(values)
    labels = [0] * len(out_vals)
    intervals: list[dict[str, Any]] = []

    num_events = max(3, int(len(out_vals) * anomaly_rate / 4))
    candidate_indices = sorted(py_rng.sample(range(30, len(out_vals) - 25), num_events))

    for idx in candidate_indices:
        if labels[idx] == 1:
            continue
        anomaly_type = py_rng.choice(["spike", "drift", "dropout"])
        if anomaly_type == "spike":
            out_vals[idx] = round(out_vals[idx] + py_rng.uniform(*spike_delta), 3)
            labels[idx] = 1
            intervals.append(
                {
                    "start": timestamps[idx],
                    "end": timestamps[idx],
                    "type": "spike",
                    "source_type": "SIMULATED",
                }
            )
        elif anomaly_type == "drift":
            drift_len = py_rng.randint(4, 8)
            end_idx = min(len(out_vals) - 1, idx + drift_len - 1)
            for offset in range(end_idx - idx + 1):
                out_vals[idx + offset] = round(
                    out_vals[idx + offset] + 2.4 * (offset + 1),
                    3,
                )
                labels[idx + offset] = 1
            intervals.append(
                {
                    "start": timestamps[idx],
                    "end": timestamps[end_idx],
                    "type": "rapid_drift",
                    "source_type": "SIMULATED",
                }
            )
        else:
            out_vals[idx] = round(out_vals[idx] - spike_delta[1] * 1.3, 3)
            labels[idx] = 1
            intervals.append(
                {
                    "start": timestamps[idx],
                    "end": timestamps[idx],
                    "type": "sudden_drop",
                    "source_type": "SIMULATED",
                }
            )

    return out_vals, labels, intervals


def write_metric_files(
    output_dir: Path,
    metric: str,
    forecast_ts: list[str],
    forecast_vals: list[float],
    anom_ts: list[str],
    anom_vals: list[float],
    anom_labels: list[int],
    anom_intervals: list[dict[str, Any]],
) -> None:
    """Write standardized per-metric CSV and label JSON files consumed by evaluate_*.py."""
    fc_df = pd.DataFrame(
        {
            "timestamp": forecast_ts,
            "value": forecast_vals,
            "source_type": "SIMULATED",
        }
    )
    fc_df.to_csv(output_dir / f"{metric}_forecast.csv", index=False)

    anom_df = pd.DataFrame(
        {
            "timestamp": anom_ts,
            "value": anom_vals,
            "is_anomaly": anom_labels,
            "source_type": "SIMULATED",
        }
    )
    anom_df.to_csv(output_dir / f"{metric}_anomaly.csv", index=False)

    label_path = output_dir / f"{metric}_anomaly_labels.json"
    label_path.write_text(json.dumps(anom_intervals, indent=2), encoding="utf-8")


def main() -> None:
    """CLI entry point for synthetic evaluation dataset generation."""
    parser = argparse.ArgumentParser(description="Generate synthetic poultry sensor datasets")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help="Target directory for generated CSV/JSON evaluation files",
    )
    parser.add_argument("--days", type=int, default=2, help="Number of days to simulate")
    args = parser.parse_args()

    out_dir: Path = args.output_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    fc_ts, fc_temps, fc_hums = generate_normal_sensor_data(num_days=args.days, seed=42)
    an_ts, base_temps, base_hums = generate_normal_sensor_data(num_days=args.days, seed=101)

    anom_temps, temp_labels, temp_intervals = inject_anomalies(
        an_ts,
        base_temps,
        anomaly_rate=0.02,
        seed=101,
        spike_delta=(7.5, 12.0),
    )
    anom_hums, hum_labels, hum_intervals = inject_anomalies(
        an_ts,
        base_hums,
        anomaly_rate=0.02,
        seed=202,
        spike_delta=(16.0, 24.0),
    )

    write_metric_files(
        out_dir,
        "TEMPERATURE",
        fc_ts,
        fc_temps,
        an_ts,
        anom_temps,
        temp_labels,
        temp_intervals,
    )
    write_metric_files(
        out_dir,
        "HUMIDITY",
        fc_ts,
        fc_hums,
        an_ts,
        anom_hums,
        hum_labels,
        hum_intervals,
    )

    print(
        f"Generated SIMULATED evaluation datasets in {out_dir} "
        f"({len(fc_ts)} points/metric, {sum(temp_labels)} TEMPERATURE anomaly points)."
    )


if __name__ == "__main__":
    main()
