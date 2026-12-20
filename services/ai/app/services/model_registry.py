"""Model registry - lazy loading, Hugging Face auto-fetch, and caching."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger("model_registry")


def resolve_device(configured_device: str) -> str:
    """Resolve `auto` device safely without crashing when CUDA driver is absent."""
    if configured_device != "auto":
        return configured_device
    try:
        import torch

        return "cuda" if torch.cuda.is_available() else "cpu"
    except Exception:
        return "cpu"


class ModelRegistry:
    """Manages lazy model loading, caching, and version metadata."""

    def __init__(self) -> None:
        self._models: dict[str, Any] = {}
        self._names: dict[str, str] = {
            "yolo": "chicken_yolov11s",
            "anomaly": "statistical_chronos_ensemble",
            "forecast": "chronos_bolt_tiny",
            "risk": "rule_based_risk",
        }
        self._versions: dict[str, str] = {
            "yolo": "icekhoffi-yolov11s-best-v1",
            "anomaly": "1.1.0",
            "forecast": settings.chronos_model_id,
            "risk": settings.risk_rule_version,
        }
        self._loaded: dict[str, bool] = {
            "yolo": False,
            "chronos": False,
            "anomaly": True,
            "forecast": True,
            "risk": True,
        }
        self._errors: dict[str, str] = {}

    def get_status(self) -> dict[str, bool]:
        """Return readiness status of all 4 functional AI pipelines without eager heavy imports."""
        yolo_ready = (
            self._loaded.get("yolo", False)
            or self._find_local_yolo_path() is not None
            or settings.auto_download_models
        ) and "yolo" not in self._errors
        return {
            "yolo": yolo_ready,
            "anomaly": "anomaly" not in self._errors,
            "forecast": "forecast" not in self._errors,
            "risk": "risk" not in self._errors,
        }

    def get_loaded_flags(self) -> dict[str, bool]:
        """Return whether heavy model weights have already been instantiated in memory."""
        return dict(self._loaded)

    def get_yolo(self) -> Any:
        """Get or lazy-load the specialized chicken YOLO detector."""
        if "yolo" not in self._models:
            self._load_yolo()
        return self._models.get("yolo")

    def _find_local_yolo_path(self) -> Path | None:
        """Locate best available local YOLO checkpoint."""
        if settings.yolo_model_path and settings.yolo_model_path.exists():
            return settings.yolo_model_path

        candidates = [
            settings.models_dir / "chicken_yolov11s_finetuned.pt",
            Path(__file__).resolve().parents[2]
            / "artifacts"
            / "models"
            / "chicken_yolov11s_finetuned.pt",
            settings.models_dir / "chicken_yolov11s.pt",
            Path(__file__).resolve().parents[2] / "artifacts" / "models" / "chicken_yolov11s.pt",
            settings.models_dir / "yolov8n.pt",
            Path(__file__).resolve().parents[2] / "artifacts" / "models" / "yolov8n.pt",
        ]
        for candidate in candidates:
            if candidate.exists():
                return candidate
        return None

    def _download_yolo_from_hf(self) -> Path | None:
        """Download specialized chicken detector from Hugging Face Hub if missing locally."""
        if not settings.auto_download_models:
            return None
        try:
            os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
            from huggingface_hub import hf_hub_download

            target_dir = settings.models_dir
            target_dir.mkdir(parents=True, exist_ok=True)
            cached = Path(
                hf_hub_download(
                    repo_id=settings.yolo_hf_repo_id,
                    filename=settings.yolo_hf_filename,
                    repo_type=settings.yolo_hf_repo_type,
                )
            )
            dst = target_dir / "chicken_yolov11s.pt"
            dst.write_bytes(cached.read_bytes())
            logger.info(f"Downloaded chicken detector from {settings.yolo_hf_repo_id} to {dst}")
            return dst
        except Exception as exc:
            logger.warning(f"Auto-download of chicken YOLO weights failed: {exc}")
            return None

    def _load_yolo(self) -> None:
        """Load YOLO checkpoint via Ultralytics with CPU/GPU auto-resolution."""
        try:
            from ultralytics import YOLO

            model_path = self._find_local_yolo_path() or self._download_yolo_from_hf()
            if model_path is None or not model_path.exists():
                logger.warning("No YOLO weights available; activating mock development mode")
                self._models["yolo"] = None
                self._names["yolo"] = "chicken_yolov11s"
                self._versions["yolo"] = "mock"
                self._loaded["yolo"] = True
                return

            device = resolve_device(settings.device)
            logger.info(f"Loading YOLO detector from {model_path} on device={device}")
            model = YOLO(str(model_path))
            model.to(device)

            self._models["yolo"] = model
            if "finetuned" in model_path.name:
                self._names["yolo"] = "chicken_yolov11s_finetuned"
                self._versions["yolo"] = "smart-poultry-yolov11s-multibarn-v2"
            elif "chicken_yolov11s" in model_path.name:
                self._names["yolo"] = "chicken_yolov11s"
                self._versions["yolo"] = "icekhoffi-yolov11s-best-v1"
            else:
                self._names["yolo"] = model_path.stem
                self._versions["yolo"] = model_path.name
            self._loaded["yolo"] = True
            self._errors.pop("yolo", None)
        except Exception as exc:
            logger.error(f"Failed to load YOLO detector: {exc}")
            self._models["yolo"] = None
            self._versions["yolo"] = "error"
            self._loaded["yolo"] = False
            self._errors["yolo"] = str(exc)

    def get_chronos(self) -> Any:
        """Get or lazy-load Amazon Chronos-Bolt zero-shot time-series foundation pipeline."""
        if not settings.enable_chronos:
            return None
        if "chronos" not in self._models:
            self._load_chronos()
        return self._models.get("chronos")

    def _load_chronos(self) -> None:
        """Lazy-load `amazon/chronos-bolt-tiny` (~9M params, <500MB RAM/VRAM)."""
        try:
            os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
            import torch
            from chronos import BaseChronosPipeline

            device = resolve_device(settings.device)
            dtype = (
                torch.bfloat16 if device == "cuda" and settings.half_precision else torch.float32
            )
            logger.info(f"Loading Chronos-Bolt model '{settings.chronos_model_id}' on {device}")
            pipeline = BaseChronosPipeline.from_pretrained(
                settings.chronos_model_id,
                device_map=device,
                dtype=dtype,
            )
            self._models["chronos"] = pipeline
            self._names["forecast"] = "chronos_bolt_tiny"
            self._versions["forecast"] = settings.chronos_model_id
            self._loaded["chronos"] = True
            self._errors.pop("chronos", None)
        except Exception as exc:
            logger.warning(f"Chronos-Bolt unavailable ({exc}); statistical baselines will be used")
            self._models["chronos"] = None
            self._loaded["chronos"] = False
            self._errors["chronos"] = str(exc)

    def get_name(self, key: str) -> str:
        """Return registered model name for a pipeline key."""
        return self._names.get(key, key)

    def get_version(self, key: str) -> str:
        """Return registered model version for a pipeline key."""
        return self._versions.get(key, "unknown")


model_registry = ModelRegistry()
