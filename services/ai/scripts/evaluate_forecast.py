#!/usr/bin/env python3
"""Forecasting evaluation script - compares Amazon Chronos-Bolt-Tiny vs statistical baselines."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import TYPE_CHECKING, Any

import numpy as np
import pandas as pd

from app.core.logging import setup_logging
from app.pipelines.forecasting.chronos_bolt import chronos_bolt_forecast
from app.pipelines.forecasting.moving_average import arima_forecast
from app.pipelines.forecasting.persistence import (
    evaluate_forecast_accuracy,
    exponential_smoothing_forecast,
    moving_average_forecast,
    persistence_forecast,
)
from app.schemas.timeseries import ForecastPoint, TelemetryPoint
from app.services.model_registry import model_registry

if TYPE_CHECKING:
    from collections.abc import Callable

logger = setup_logging()


def load_timeseries_data(data_dir: Path, metric: str) -> list[TelemetryPoint]:
    """Load chronological time-series data for a metric."""
    candidates = sorted(data_dir.glob(f"*{metric}*forecast*.csv")) or sorted(
        data_dir.glob(f"*{metric}*.csv")
    )
    if not candidates:
        msg = f"No forecast CSV file found for metric '{metric}' in {data_dir}"
        raise FileNotFoundError(msg)

    df = pd.read_csv(candidates[0])
    if "timestamp" not in df.columns or "value" not in df.columns:
        msg = f"CSV {candidates[0]} must contain 'timestamp' and 'value' columns"
        raise ValueError(msg)

    return [
        TelemetryPoint(
            measured_at=pd.to_datetime(row["timestamp"], utc=True).to_pydatetime(),
            value=float(row["value"]),
        )
        for _, row in df.iterrows()
    ]


def build_model_runners(
    chronos_pipe: Any,
) -> dict[str, Callable[[list[TelemetryPoint], int], list[ForecastPoint]]]:
    """Assemble candidate forecasters (baselines + Chronos-Bolt-Tiny)."""
    runners: dict[str, Callable[[list[TelemetryPoint], int], list[ForecastPoint]]] = {
        "persistence": persistence_forecast,
        "moving_average_10": lambda hist, hor: moving_average_forecast(hist, hor, window=10),
        "exponential_smoothing": lambda hist, hor: exponential_smoothing_forecast(
            hist,
            hor,
            alpha=0.3,
        ),
        "arima_1_1_1": arima_forecast,
    }
    if chronos_pipe is not None:
        runners["chronos_bolt_tiny"] = lambda hist, hor: chronos_bolt_forecast(
            chronos_pipe,
            hist,
            hor,
        )
    return runners


def rolling_evaluation(
    series: list[TelemetryPoint],
    horizon_minutes: int,
    context_minutes: int = 120,
    num_windows: int = 25,
) -> dict[str, Any]:
    """Run chronological rolling-origin evaluation across the test partition."""
    chronos_pipe = model_registry.get_chronos()
    runners = build_model_runners(chronos_pipe)

    # Chronological 70/30 split — evaluate strictly on last 30% test segment
    test_start = max(context_minutes, int(len(series) * 0.7))
    max_origin = len(series) - horizon_minutes
    if max_origin <= test_start:
        msg = "Time series too short for chronological rolling evaluation"
        raise ValueError(msg)

    step = max(1, (max_origin - test_start) // max(1, num_windows))
    origins = list(range(test_start, max_origin, step))

    collected: dict[str, dict[str, list[float]]] = {
        name: {"mae": [], "rmse": [], "mape": []} for name in runners
    }

    for origin in origins:
        context = series[max(0, origin - context_minutes) : origin]
        actual = [p.value for p in series[origin : origin + horizon_minutes]]

        for name, runner in runners.items():
            try:
                preds = runner(context, horizon_minutes)
                metrics = evaluate_forecast_accuracy(actual, [p.value for p in preds])
                if metrics:
                    collected[name]["mae"].append(float(metrics["mae"]))
                    collected[name]["rmse"].append(float(metrics["rmse"]))
                    collected[name]["mape"].append(float(metrics["mape"]))
            except Exception as exc:
                logger.warning(f"Forecaster {name} failed at origin {origin}: {exc}")

    summary: dict[str, Any] = {}
    for name, vals in collected.items():
        if vals["mae"]:
            summary[name] = {
                "mae_mean": round(float(np.mean(vals["mae"])), 4),
                "mae_std": round(float(np.std(vals["mae"])), 4),
                "rmse_mean": round(float(np.mean(vals["rmse"])), 4),
                "rmse_std": round(float(np.std(vals["rmse"])), 4),
                "mape_mean": round(float(np.mean(vals["mape"])), 4),
                "n_splits": len(vals["mae"]),
            }
    return summary


def horizon_evaluation(
    series: list[TelemetryPoint],
    horizons: list[int],
    context_minutes: int = 120,
) -> dict[str, Any]:
    """Compare forecast degradation across multiple horizons (e.g., 5, 10, 15, 30 min)."""
    chronos_pipe = model_registry.get_chronos()
    runners = build_model_runners(chronos_pipe)

    max_h = max(horizons)
    origin = len(series) - max_h
    context = series[max(0, origin - context_minutes) : origin]

    results: dict[str, Any] = {}
    for hor in horizons:
        actual = [p.value for p in series[origin : origin + hor]]
        hor_summary: dict[str, Any] = {}
        for name, runner in runners.items():
            preds = runner(context, hor)
            metrics = evaluate_forecast_accuracy(actual, [p.value for p in preds])
            if metrics:
                hor_summary[name] = metrics
        results[f"horizon_{hor}min"] = hor_summary
    return results


def main() -> None:
    """CLI entry point for forecasting evaluation."""
    parser = argparse.ArgumentParser(description="Evaluate poultry sensor forecasting models")
    parser.add_argument("--data-dir", type=Path, required=True, help="Time-series eval directory")
    parser.add_argument("--metric", type=str, default="TEMPERATURE", help="TEMPERATURE or HUMIDITY")
    parser.add_argument("--output", type=Path, required=True, help="Output JSON file")
    parser.add_argument("--horizon", type=int, default=10, help="Primary horizon in minutes")
    parser.add_argument(
        "--horizons",
        type=int,
        nargs="+",
        default=[5, 10, 15, 30],
        help="Horizons to benchmark",
    )
    args = parser.parse_args()

    series = load_timeseries_data(args.data_dir, args.metric)
    rolling = rolling_evaluation(series, horizon_minutes=args.horizon)
    by_horizon = horizon_evaluation(series, horizons=args.horizons)

    winner = min(rolling.items(), key=lambda kv: float(kv[1]["mae_mean"]))[0] if rolling else None

    payload: dict[str, Any] = {
        "metric": args.metric,
        "source_type": "SIMULATED",
        "data_points": len(series),
        "split_strategy": "chronological_70_30_rolling_origin",
        "default_horizon_min": args.horizon,
        "best_model_by_rolling_mae": winner,
        "rolling_evaluation": rolling,
        "horizon_evaluation": by_horizon,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    logger.info(f"Saved forecast evaluation to {args.output} — winner: {winner}")


if __name__ == "__main__":
    main()
