"""AI Service configuration using pydantic-settings."""

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Service
    service_name: str = "ai-service"
    service_port: int = 8000
    log_level: str = "INFO"

    # Model artifacts (not committed to git)
    models_dir: Path = Path("./artifacts/models")
    yolo_model_path: Optional[Path] = None  # e.g., artifacts/models/yolov8n.pt

    # Inference
    default_confidence_threshold: float = 0.25
    default_iou_threshold: float = 0.45
    max_image_size: int = 1280
    max_video_duration_sec: int = 300
    max_frames_per_video: int = 50

    # Device
    device: str = "auto"  # auto, cuda, cpu
    half_precision: bool = True

    # Time series
    min_history_points_anomaly: int = 10
    min_history_points_forecast: int = 30
    default_forecast_horizon_min: int = 10
    default_sampling_interval_min: int = 1

    # Risk
    risk_rule_version: str = "1.0.0"

    # External
    backend_base_url: str = "http://backend:8080/api/v1"

    # Evaluation
    eval_data_dir: Path = Path("./artifacts/eval_data")


settings = Settings()