#!/usr/bin/env python
"""Generate synthetic sensor data for anomaly/forecast evaluation."""

import json
import random
import numpy as np
from datetime import datetime, timedelta
from pathlib import Path
import pandas as pd

np.random.seed(42)
random.seed(42)

OUTPUT_DIR = Path("/home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/artifacts/eval_data/timeseries")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def generate_normal_sensor_data(num_days=7, interval_min=1):
    """Generate normal sensor data with daily patterns."""
    points_per_day = 24 * 60 // interval_min
    total_points = num_days * points_per_day
    
    timestamps = []
    temps = []
    humids = []
    
    start_time = datetime.now() - timedelta(days=num_days)
    
    for i in range(total_points):
        t = start_time + timedelta(minutes=i * interval_min)
        timestamps.append(t.isoformat())
        
        # Temperature: daily cycle (cooler at night, warmer at day)
        hour = t.hour + t.minute / 60
        daily_temp = 25 + 5 * np.sin(2 * np.pi * (hour - 6) / 24)  # Peak at 18:00
        noise = np.random.normal(0, 0.5)
        temps.append(round(daily_temp + noise, 2))
        
        # Humidity: inverse correlation with temperature
        daily_humid = 70 - 10 * np.sin(2 * np.pi * (hour - 6) / 24)
        noise = np.random.normal(0, 2)
        humids.append(round(np.clip(daily_humid + noise, 30, 95), 2))
    
    return timestamps, temps, humids


def inject_anomalies(timestamps, temps, humids, anomaly_rate=0.02):
    """Inject anomalies into the data."""
    timestamps = list(timestamps)
    temps = list(temps)
    humids = list(humids)
    labels = [0] * len(temps)  # 0 = normal, 1 = anomaly
    
    num_anomalies = int(len(temps) * anomaly_rate)
    anomaly_indices = random.sample(range(len(temps)), num_anomalies)
    
    for idx in anomaly_indices:
        anomaly_type = random.choice(['spike', 'drift', 'stuck', 'dropout'])
        
        if anomaly_type == 'spike':
            # Sudden temperature spike
            temps[idx] += random.uniform(8, 15)
            labels[idx] = 1
        elif anomaly_type == 'drift':
            # Gradual drift over several points
            drift_len = random.randint(5, 20)
            for j in range(min(drift_len, len(temps) - idx)):
                temps[idx + j] += random.uniform(0.5, 1.5) * (j + 1)
                labels[idx + j] = 1
        elif anomaly_type == 'stuck':
            # Sensor stuck at same value
            stuck_len = random.randint(10, 30)
            stuck_val = temps[idx]
            for j in range(min(stuck_len, len(temps) - idx)):
                temps[idx + j] = stuck_val + random.uniform(-0.1, 0.1)
                labels[idx + j] = 1
        elif anomaly_type == 'dropout':
            # Missing data (simulated as extreme value)
            temps[idx] = -999
            labels[idx] = 1
    
    return timestamps, temps, humids, labels


def generate_forecast_test_data():
    """Generate data specifically for forecast evaluation."""
    # Create multiple time series with different patterns
    series = []
    
    for series_id in range(5):
        timestamps, temps, humids = generate_normal_sensor_data(num_days=14, interval_min=1)
        
        # Add some anomalies in the latter part for testing
        timestamps, temps, humids, labels = inject_anomalies(
            timestamps, temps, humids, anomaly_rate=0.01
        )
        
        series.append({
            'series_id': f'sensor_{series_id}',
            'timestamps': timestamps,
            'temperature': temps,
            'humidity': humids,
            'anomaly_labels': labels
        })
    
    return series


def save_as_json(series, filepath):
    """Save as JSON for API testing."""
    with open(filepath, 'w') as f:
        json.dump(series, f, indent=2)


def save_as_csv(series, filepath):
    """Save as CSV for analysis."""
    all_rows = []
    for s in series:
        for i, ts in enumerate(s['timestamps']):
            all_rows.append({
                'series_id': s['series_id'],
                'timestamp': ts,
                'temperature': s['temperature'][i],
                'humidity': s['humidity'][i],
                'is_anomaly': s['anomaly_labels'][i]
            })
    df = pd.DataFrame(all_rows)
    df.to_csv(filepath, index=False)


def main():
    print("Generating synthetic sensor data...")
    
    # Generate forecast test data (multiple series)
    series = generate_forecast_test_data()
    
    # Save
    json_path = OUTPUT_DIR / "sensor_data_forecast_test.json"
    csv_path = OUTPUT_DIR / "sensor_data_forecast_test.csv"
    
    save_as_json(series, json_path)
    save_as_csv(series, csv_path)
    
    print(f"Saved forecast test data: {json_path}")
    print(f"Saved forecast test CSV: {csv_path}")
    
    # Generate anomaly detection test data (single long series with known anomalies)
    timestamps, temps, humids = generate_normal_sensor_data(num_days=30, interval_min=1)
    timestamps, temps, humids, labels = inject_anomalies(timestamps, temps, humids, anomaly_rate=0.03)
    
    anomaly_data = [{
        'series_id': 'anomaly_test_sensor',
        'timestamps': timestamps,
        'temperature': temps,
        'humidity': humids,
        'anomaly_labels': labels
    }]
    
    json_path = OUTPUT_DIR / "sensor_data_anomaly_test.json"
    csv_path = OUTPUT_DIR / "sensor_data_anomaly_test.csv"
    
    save_as_json(anomaly_data, json_path)
    save_as_csv(anomaly_data, csv_path)
    
    print(f"Saved anomaly test data: {json_path}")
    print(f"Saved anomaly test CSV: {csv_path}")
    
    # Print stats
    total_points = len(timestamps)
    num_anomalies = sum(labels)
    print(f"\nAnomaly test data: {total_points} points, {num_anomalies} anomalies ({num_anomalies/total_points*100:.2f}%)")
    
    # Anomaly type distribution
    anomaly_types = []
    i = 0
    while i < len(labels):
        if labels[i] == 1:
            j = i
            while j < len(labels) and labels[j] == 1:
                j += 1
            anomaly_types.append(j - i)
            i = j
        else:
            i += 1
    print(f"Anomaly segments: {len(anomaly_types)}, lengths: {anomaly_types[:10]}...")


if __name__ == "__main__":
    main()
