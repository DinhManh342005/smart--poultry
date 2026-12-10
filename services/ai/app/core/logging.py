"""Logging configuration for AI Service."""

from __future__ import annotations

import logging
import sys

from app.core.config import settings


def setup_logging(request_id: str | None = None) -> logging.Logger:
    """Configure structured logging with optional request ID."""
    log_format = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
    if request_id:
        log_format = f"%(asctime)s | %(levelname)-8s | %(name)s | req_id={request_id} | %(message)s"

    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format=log_format,
        handlers=[logging.StreamHandler(sys.stdout)],
        force=True,
    )

    # Reduce noise from third-party libraries
    for noisy in ("ultralytics", "cv2", "PIL", "urllib3", "transformers", "httpx"):
        logging.getLogger(noisy).setLevel(logging.WARNING)

    return logging.getLogger("ai-service")


def get_logger(name: str) -> logging.Logger:
    """Get logger with module name."""
    return logging.getLogger(f"ai-service.{name}")
