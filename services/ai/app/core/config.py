"""AI Service configuration using pydantic-settings."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# Versioned & cited fallback thresholds (DEC-016).
# House-specific `threshold_config` from Backend always takes priority over these defaults.
DEFAULT_FALLBACK_THRESHOLD_VERSION = "2026.1-broiler-ref"
DEFAULT_FALLBACK_THRESHOLD_SOURCE = (
    "Ross 308 / Cobb500 Broiler Management Handbook (grow-out reference; "
    "house threshold_config takes precedence per DEC-016)"
)

DEFAULT_FALLBACK_THRESHOLDS: dict[str, dict[str, float]] = {
    "TEMPERATURE": {
        "normal_max": 30.0,
        "attention_max": 33.0,
        "critical_min": 15.0,
        "critical_max": 36.0,
        "brooding_min": 28.0,
    },
    "HUMIDITY": {
        "normal_max": 70.0,
        "attention_max": 80.0,
        "critical_min": 30.0,
        "critical_max": 90.0,
        "early_stage_min": 40.0,
    },
    "AIR_QUALITY": {
        "normal_max": 100.0,
        "attention_max": 200.0,
        "critical_max": 300.0,
    },
    "CO2": {
        "normal_max": 1500.0,
        "attention_max": 2500.0,
        "critical_max": 5000.0,
    },
    "NH3": {
        "normal_max": 15.0,
        "attention_max": 25.0,
        "critical_max": 50.0,
    },
}


class Settings(BaseSettings):
    """Runtime settings read from environment variables or `.env`."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Service
    service_name: str = "ai-service"
    service_port: int = Field(
        default=8001,
        validation_alias=AliasChoices("AI_SERVICE_PORT", "SERVICE_PORT"),
    )
    log_level: str = "INFO"

    # Model artifacts (not committed to git)
    models_dir: Path = Path("./artifacts/models")
    annotated_dir: Path = Path("./artifacts/annotated")
    yolo_model_path: Path | None = None
    yolo_hf_repo_id: str = "IceKhoffi/chicken-object-detection-yolov11s"
    yolo_hf_filename: str = "best.pt"
    yolo_hf_repo_type: str = "model"
    auto_download_models: bool = True

    # Inference & vision tuning (conf=0.30 tuned via 100-image sweep in AI_EVALUATION_REPORT.md)
    default_confidence_threshold: float = 0.30
    default_iou_threshold: float = 0.45
    max_image_size: int = 1280
    yolo_inference_imgsz: int = 640
    max_video_duration_sec: int = 300
    max_frames_per_video: int = 50
    allowed_detection_classes: list[str] = Field(
        default_factory=lambda: ["chicken", "broiler", "hen", "rooster", "poultry", "bird", "0"]
    )

    # ChickSense-style DBSCAN dense clustering (normalized coordinates [0, 1])
    dbscan_eps_norm: float = 0.10
    dbscan_min_samples: int = 4

    # Device
    device: str = "auto"  # auto, cuda, cpu
    half_precision: bool = True

    # Time series & foundation forecasting
    chronos_model_id: str = "amazon/chronos-bolt-tiny"
    enable_chronos: bool = True
    min_history_points_anomaly: int = 10
    min_history_points_forecast: int = 30
    default_forecast_horizon_min: int = 10
    default_sampling_interval_min: int = 1

    # Risk & configurable fallback thresholds (DEC-016: house threshold_config takes priority)
    risk_rule_version: str = "1.1.0"
    fallback_threshold_version: str = DEFAULT_FALLBACK_THRESHOLD_VERSION
    fallback_threshold_source: str = DEFAULT_FALLBACK_THRESHOLD_SOURCE
    fallback_thresholds: dict[str, dict[str, float]] = Field(
        default_factory=lambda: {k: dict(v) for k, v in DEFAULT_FALLBACK_THRESHOLDS.items()}
    )

    # External & inter-service security (ADR-004)
    backend_base_url: str = "http://backend:8080/api/v1"
    ai_internal_token: str = Field(
        default="",
        validation_alias=AliasChoices("AI_INTERNAL_TOKEN", "ai_internal_token"),
    )

    # Evaluation
    eval_data_dir: Path = Path("./artifacts/eval_data")

    def get_metric_thresholds(
        self,
        metric: str,
        override: dict[str, Any] | None = None,
    ) -> tuple[dict[str, float], bool]:
        """Resolve thresholds for a metric, preferring house-specific override (DEC-016)."""
        base = dict(self.fallback_thresholds.get(metric, {}))
        if override:
            merged = {**base, **{k: float(v) for k, v in override.items() if v is not None}}
            return merged, False
        return base, bool(base)


settings = Settings()
