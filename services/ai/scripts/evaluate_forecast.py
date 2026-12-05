#!/usr/bin/env python
"""Forecasting evaluation script - MAE, RMSE, rolling evaluation."""

import argparse
import json
from pathlib import Path
from typing import List, Dict, Tuple
import numpy as np
import pandas as pd
from datetime import datetime, timedelta

from app.pipelines.forecasting.persistence import (
    persistence_forecast, moving_average_forecast, exponential_smoothing_forecast,
    evaluate_forecast_accuracy, select_best_baseline
)
from app.pipelines.forecasting.moving_average import arima_forecast
from app.schemas.timeseries import TelemetryPoint
from app.core.logging import setup_logging

logger = setup_logging()


def load_timeseries_data(data_dir: Path, metric: str) -> List[TelemetryPoint]:
    """Load time series data from CSV or JSON."""
    # Try CSV first
    csv_files = list(data_dir.glob(f"*{metric}*.csv"))
    if csv_files:
        df = pd.read_csv(csv_files[0])
        # Expect columns: timestamp, value
        if "timestamp" in df.columns and "value" in df.columns:
            return [
                TelemetryPoint(measured_at=pd.to_datetime(row["timestamp"]), value=float(row["value"]))
                for _, row in df.iterrows()
            ]

    # Try JSON
    json_files = list(data_dir.glob(f"*{metric}*.json"))
    if json_files:
        with open(json_files[0]) as f:
            data = json.load(f)
        return [
            TelemetryPoint(measured_at=pd.to_datetime(d["measured_at"]), value=float(d["value"]))
            for d in data
        ]

    raise FileNotFoundError(f"No data file found for {metric} in {data_dir}")


def rolling_evaluation(
    series: List[TelemetryPoint],
    horizon_minutes: int,
    test_size: int,
    window_size: int = None,
    step: int = None,
) -> Dict:
    """
    Rolling window evaluation for time series forecasting.

    Expanding window: train on [0:t], test on [t:t+h]
    """
    if window_size is None:
        window_size = len(series) - test_size
    if step is None:
        step = max(1, test_size // 5)

    models = {
        "persistence": lambda h, s: persistence_forecast(h, horizon_minutes),
        "moving_average": lambda h, s: moving_average_forecast(h, horizon_minutes, window=min(20, len(h))),
        "exponential_smoothing": lambda h, s: exponential_smoothing_forecast(h, horizon_minutes),
    }

    # Add ARIMA if available
    try:
        models["arima"] = lambda h, s: arima_forecast(h, horizon_minutes)
    except Exception:
        pass

    results = {name: {"mae": [], "rmse": [], "mape": []} for name in models}
    n_splits = 0

    for train_end in range(window_size, len(series) - horizon_minutes, step):
        train = series[:train_end]
        test = series[train_end:train_end + horizon_minutes]

        if len(test) < horizon_minutes:
            break

        test_values = [p.value for p in test]

        for name, model_fn in models.items():
            try:
                preds = model_fn(train, series)
                pred_values = [p.value for p in preds[:horizon_minutes]]
                metrics = evaluate_forecast_accuracy(test_values, pred_values)

                if metrics:
                    results[name]["mae"].append(metrics["mae"])
                    results[name]["rmse"].append(metrics["rmse"])
                    results[name]["mape"].append(metrics["mape"])
            except Exception as e:
                logger.warning(f"{name} failed at split {n_splits}: {e}")

        n_splits += 1

    # Aggregate
    summary = {}
    for name, metrics in results.items():
        if metrics["mae"]:
            summary[name] = {
                "mae_mean": float(np.mean(metrics["mae"])),
                "mae_std": float(np.std(metrics["mae"])),
                "rmse_mean": float(np.mean(metrics["rmse"])),
                "rmse_std": float(np.std(metrics["rmse"])),
                "mape_mean": float(np.mean(metrics["mape"])),
                "mape_std": float(np.std(metrics["mape"])),
                "n_splits": n_splits,
            }

    return summary


def horizon_evaluation(
    series: List[TelemetryPoint],
    horizons: List[int],
    test_size: int = 50,
) -> Dict:
    """Evaluate forecast accuracy at different horizons."""
    train = series[:-test_size]
    test = series[-test_size:]

    results = {}
    for horizon in horizons:
        horizon_results = {}
        test_values = [p.value for p in test[:horizon]]

        models = {
            "persistence": persistence_forecast,
            "moving_average": lambda h, **kw: moving_average_forecast(h, horizon),
            "exponential_smoothing": lambda h, **kw: exponential_smoothing_forecast(h, horizon),
        }

        try:
            models["arima"] = lambda h, **kw: arima_forecast(h, horizon)
        except Exception:
            pass

        for name, model_fn in models.items():
            try:
                preds = model_fn(train, horizon_minutes=horizon)
                pred_values = [p.value for p in preds[:horizon]]
                metrics = evaluate_forecast_accuracy(test_values, pred_values)
                if metrics:
                    horizon_results[name] = metrics
            except Exception as e:
                logger.warning(f"{name} failed at horizon {horizon}: {e}")

        if horizon_results:
            results[f"horizon_{horizon}min"] = horizon_results

    return results


def main():
    parser = argparse.ArgumentParser(description="Evaluate forecasting models")
    parser.add_argument("--data-dir", type=Path, required=True, help="Directory with time series data")
    parser.add_argument("--metric", type=str, default="TEMPERATURE", help="Metric to evaluate")
    parser.add_argument("--output", type=Path, required=True, help="Output JSON file")
    parser.add_argument("--horizon", type=int, default=10, help="Forecast horizon in minutes")
    parser.add_argument("--test-size", type=int, default=50, help="Test set size")
    parser.add_argument("--horizons", type=int, nargs="+", default=[5, 10, 15, 30], help="Horizons to evaluate")
    args = parser.parse_args()

    # Load data
    series = load_timeseries_data(args.data_dir, args.metric)
    logger.info(f"Loaded {len(series)} data points for {args.metric}")

    if len(series) < args.test_size + 30:
        raise ValueError(f"Insufficient data: need at least {args.test_size + 30} points")

    # Rolling evaluation
    logger.info("Running rolling evaluation...")
    rolling = rolling_evaluation(
        series,
        args.horizon,
        args.test_size,
    )

    # Horizon evaluation
    logger.info("Running horizon evaluation...")
    horizon = horizon_evaluation(series, args.horizons, args.test_size)

    # Best model selection
    best = select_best_baseline(series, args.horizon, args.test_size)

    # Combine
    all_metrics = {
        "metric": args.metric,
        "data_points": len(series),
        "test_size": args.test_size,
        "default_horizon_min": args.horizon,
        "best_baseline": best,
        "rolling_evaluation": rolling,
        "horizon_evaluation": horizon,
    }

    # Save
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with open(args.output, "w") as f:
        json.dump(all_metrics, f, indent=2)

    logger.info(f"Results saved to {args.output}")
    logger.info(f"Best baseline: {best}")
    for name, m in rolling.items():
        logger.info(f"  {name}: MAE={m['mae_mean']:.4f}±{m['mae_std']:.4f}, RMSE={m['rmse_mean']:.4f}")


if __name__ == "__main__":
    main()