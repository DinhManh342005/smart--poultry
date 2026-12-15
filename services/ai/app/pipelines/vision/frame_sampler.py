"""Frame sampling and bounded media loading for image/video analysis."""

from __future__ import annotations

import os
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import TYPE_CHECKING, Any
from urllib.parse import urlparse

from app.core.config import settings
from app.core.errors import MediaProcessingError
from app.core.logging import get_logger

if TYPE_CHECKING:
    import numpy as np

logger = get_logger("frame_sampler")

_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".webp"}
_MIME_TO_EXTENSION = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/bmp": ".bmp",
    "video/mp4": ".mp4",
    "video/x-msvideo": ".avi",
    "video/quicktime": ".mov",
    "video/webm": ".webm",
}
_MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024  # 50 MB media bound


def _resolve_local_or_remote(media_url: str) -> tuple[Path, Path | None]:
    """
    Resolve `file://`, local path, or `http(s)://` URL to a readable local Path.

    Returns:
        (local_path, temp_file_to_cleanup_or_None)
    """
    parsed = urlparse(media_url)
    if parsed.scheme in {"http", "https"}:
        req = urllib.request.Request(
            media_url,
            headers={"User-Agent": "SmartPoultryAI/0.1"},
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:  # noqa: S310
                content_type = resp.headers.get_content_type()
                data = resp.read(_MAX_DOWNLOAD_BYTES + 1)
        except urllib.error.HTTPError as exc:
            msg = f"Failed to download media URL (HTTP {exc.code})"
            raise MediaProcessingError(msg) from exc
        except Exception as exc:
            msg = f"Failed to download media URL: {exc.__class__.__name__}"
            raise MediaProcessingError(msg) from exc

        if len(data) > _MAX_DOWNLOAD_BYTES:
            msg = f"Media exceeds maximum allowed size ({_MAX_DOWNLOAD_BYTES} bytes)"
            raise MediaProcessingError(msg)

        suffix = Path(parsed.path).suffix.lower() or _MIME_TO_EXTENSION.get(content_type, ".jpg")
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(data)
            tmp_path = Path(tmp.name)
        return tmp_path, tmp_path

    if parsed.scheme == "file":
        # Windows: `file://C:\dir\x.jpg` parses with the drive path in netloc and an
        # empty path, while `file:///C:/dir/x.jpg` keeps a leading slash before the
        # drive letter. Rebuild a real filesystem path for both shapes.
        local = Path(parsed.netloc + parsed.path) if parsed.netloc else Path(parsed.path)
        if os.name == "nt" and local.drive == "" and local.is_absolute():
            local = Path(str(local)[1:])
        return local, None

    return Path(media_url), None


def _resize_if_needed(frame: np.ndarray) -> np.ndarray:
    """Downscale oversized frames to `settings.max_image_size` while keeping aspect ratio."""
    import cv2

    h, w = frame.shape[:2]
    max_dim = max(h, w)
    if max_dim <= settings.max_image_size:
        return frame

    scale = settings.max_image_size / float(max_dim)
    new_w = max(1, int(w * scale))
    new_h = max(1, int(h * scale))
    return cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_AREA)


async def sample_frames(
    media_url: str,
    sampling_policy: dict[str, Any] | None = None,
    max_frames: int = 50,
) -> tuple[list[tuple[np.ndarray, int]], float | None]:
    """
    Extract sampled frames from video or load single image.

    Returns:
        (list of (bgr_frame_array, timestamp_ms), video_duration_sec_or_None)
    """
    import cv2

    local_path, temp_path = _resolve_local_or_remote(media_url)
    try:
        if not local_path.exists():
            msg = f"Media file not found: {local_path}"
            raise MediaProcessingError(msg)

        if local_path.suffix.lower() in _IMAGE_EXTENSIONS:
            frame = cv2.imread(str(local_path))
            if frame is None:
                msg = f"Cannot decode image: {local_path}"
                raise MediaProcessingError(msg)
            return [(_resize_if_needed(frame), 0)], None

        cap = cv2.VideoCapture(str(local_path))
        if not cap.isOpened():
            msg = f"Cannot open video: {local_path}"
            raise MediaProcessingError(msg)

        try:
            fps = float(cap.get(cv2.CAP_PROP_FPS))
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            duration_sec = total_frames / fps if fps > 0 else 0.0

            if duration_sec > settings.max_video_duration_sec:
                msg = (
                    f"Video duration {duration_sec:.1f}s exceeds limit "
                    f"({settings.max_video_duration_sec}s)"
                )
                raise MediaProcessingError(msg)

            policy = sampling_policy or {"type": "uniform", "interval_sec": 5}
            policy_type = str(policy.get("type", "uniform"))
            effective_max = min(max_frames, settings.max_frames_per_video)

            if policy_type == "fixed_count":
                target_count = min(int(policy.get("count", 10)), effective_max)
                frame_interval = max(1, total_frames // max(1, target_count))
            else:
                interval_sec = float(policy.get("interval_sec", 5))
                frame_interval = max(1, int((fps if fps > 0 else 25.0) * interval_sec))

            frames: list[tuple[np.ndarray, int]] = []
            frame_idx = 0
            while len(frames) < effective_max:
                ret, frame = cap.read()
                if not ret:
                    break
                if frame_idx % frame_interval == 0:
                    ts_ms = int((frame_idx / fps) * 1000) if fps > 0 else frame_idx * 40
                    frames.append((_resize_if_needed(frame), ts_ms))
                frame_idx += 1

            return frames, round(duration_sec, 2)
        finally:
            cap.release()
    finally:
        if temp_path is not None and temp_path.exists():
            temp_path.unlink(missing_ok=True)
