"""Logging configuration for AI Service."""

import logging
import sys
from typing import Optional
from .config import settings


def setup_logging(request_id: Optional[str] = None) -> logging.Logger:
    """Configure structured logging with request ID."""
    log_format = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
    if request_id:
        log_format = f"%(asctime)s | %(levelname)-8s | %(name)s | req_id={request_id} | %(message)s"

    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper()),
        format=log_format,
        handlers=[logging.StreamHandler(sys.stdout)],
        force=True,
    )

    # Reduce noise from libraries
    logging.getLogger("ultralytics").setLevel(logging.WARNING)
    logging.getLogger("cv2").setLevel(logging.WARNING)
    logging.getLogger("PIL").setLevel(logging.WARNING)
    logging.getLogger("urllib3").setLevel(logging.WARNING)

    return logging.getLogger("ai-service")


def get_logger(name: str) -> logging.Logger:
    """Get logger with module name."""
    return logging.getLogger(f"ai-service.{name}")