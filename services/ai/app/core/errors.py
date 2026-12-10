"""AI Service exception hierarchy."""

from __future__ import annotations

from typing import Any


class AppError(Exception):
    """Base application error."""

    def __init__(
        self,
        message: str,
        code: str,
        details: dict[str, Any] | None = None,
        request_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.details = details or {}
        self.request_id = request_id


class ValidationError(AppError):
    """Request validation failed."""

    def __init__(
        self,
        message: str,
        details: dict[str, Any] | None = None,
        request_id: str | None = None,
    ) -> None:
        super().__init__(message, "VALIDATION_ERROR", details, request_id)


class ModelNotLoadedError(AppError):
    """Model not available for inference."""

    def __init__(self, model_name: str, request_id: str | None = None) -> None:
        super().__init__(
            f"Model '{model_name}' not loaded",
            "MODEL_NOT_LOADED",
            {"model_name": model_name},
            request_id,
        )


class InferenceError(AppError):
    """Model inference failed."""

    def __init__(self, message: str, model_name: str, request_id: str | None = None) -> None:
        super().__init__(
            message,
            "INFERENCE_ERROR",
            {"model_name": model_name},
            request_id,
        )


class UpstreamUnavailableError(AppError):
    """External service unavailable."""

    def __init__(self, service: str, request_id: str | None = None) -> None:
        super().__init__(
            f"Upstream service '{service}' unavailable",
            "UPSTREAM_UNAVAILABLE",
            {"service": service},
            request_id,
        )


class MediaProcessingError(AppError):
    """Image/video processing failed."""

    def __init__(self, message: str, request_id: str | None = None) -> None:
        super().__init__(message, "MEDIA_PROCESSING_ERROR", {}, request_id)


class InsufficientDataError(AppError):
    """Not enough data for analysis."""

    def __init__(
        self,
        message: str,
        required: int,
        available: int,
        request_id: str | None = None,
    ) -> None:
        super().__init__(
            message,
            "INSUFFICIENT_DATA",
            {"required": required, "available": available},
            request_id,
        )
