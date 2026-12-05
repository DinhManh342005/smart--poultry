"""Model registry - lazy loading and caching."""

from functools import lru_cache
from pathlib import Path
from typing import Dict, Any, Optional
import logging

from app.core.config import settings
from app.core.errors import ModelNotLoadedError
from app.core.logging import get_logger

logger = get_logger("model_registry")


class ModelRegistry:
    """Manages model loading, caching, and versioning."""

    def __init__(self):
        self._models: Dict[str, Any] = {}
        self._versions: Dict[str, str] = {}
        self._loaded: Dict[str, bool] = {}

    def get_status(self) -> Dict[str, bool]:
        """Return loading status of all registered models."""
        return {
            "yolo": self._loaded.get("yolo", False),
            "anomaly": self._loaded.get("anomaly", False),
            "forecast": self._loaded.get("forecast", False),
            "risk": self._loaded.get("risk", False),
        }

    def get_yolo(self):
        """Get or load YOLO detection model."""
        if "yolo" not in self._models:
            self._load_yolo()
        return self._models["yolo"]

    def _load_yolo(self):
        """Load YOLO model from artifacts."""
        try:
            from ultralytics import YOLO

            model_path = settings.yolo_model_path
            if not model_path or not model_path.exists():
                # Try default locations
                candidates = [
                    settings.models_dir / "yolov8n.pt",
                    Path("yolov8n.pt"),
                ]
                for c in candidates:
                    if c.exists():
                        model_path = c
                        break

            if not model_path or not model_path.exists():
                logger.warning("YOLO model not found, will use mock for development")
                self._models["yolo"] = None
                self._versions["yolo"] = "mock"
                self._loaded["yolo"] = True
                return

            logger.info(f"Loading YOLO model from {model_path}")
            model = YOLO(str(model_path))
            model.to(settings.device if settings.device != "auto" else None)

            self._models["yolo"] = model
            self._versions["yolo"] = "yolov8n"
            self._loaded["yolo"] = True
            logger.info("YOLO model loaded successfully")

        except Exception as e:
            logger.error(f"Failed to load YOLO model: {e}")
            self._models["yolo"] = None
            self._versions["yolo"] = "error"
            self._loaded["yolo"] = False

    def get_anomaly_model(self):
        """Get anomaly detection model (statistical baseline)."""
        if "anomaly" not in self._models:
            self._models["anomaly"] = "statistical_baseline_v1"
            self._versions["anomaly"] = "1.0.0"
            self._loaded["anomaly"] = True
        return self._models["anomaly"]

    def get_forecast_model(self):
        """Get forecasting model (persistence + moving average)."""
        if "forecast" not in self._models:
            self._models["forecast"] = "persistence_ma_v1"
            self._versions["forecast"] = "1.0.0"
            self._loaded["forecast"] = True
        return self._models["forecast"]

    def get_risk_model(self):
        """Get risk evaluation rules."""
        if "risk" not in self._models:
            self._models["risk"] = "rule_based_v1"
            self._versions["risk"] = settings.risk_rule_version
            self._loaded["risk"] = True
        return self._models["risk"]

    def get_version(self, model_key: str) -> str:
        return self._versions.get(model_key, "unknown")


model_registry = ModelRegistry()