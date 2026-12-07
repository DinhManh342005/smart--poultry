"""Frame sampling for video processing."""

from typing import List, Tuple, Optional
import cv2
import numpy as np
import logging
from urllib.parse import urlparse

from app.core.logging import get_logger

logger = get_logger("frame_sampler")


def _resolve_media_path(media_url: str) -> str:
    """Resolve media URL to local file path. Supports file:// and raw paths."""
    if media_url.startswith("file://"):
        parsed = urlparse(media_url)
        return parsed.path
    return media_url


async def sample_frames(
    media_url: str,
    sampling_policy: Optional[dict] = None,
    max_frames: int = 50,
) -> List[Tuple[np.ndarray, int]]:
    """
    Extract frames from video or load single image.

    Returns list of (frame_array, timestamp_ms).
    """
    # Resolve media URL to local path
    media_path = _resolve_media_path(media_url)

    # Determine if image or video
    if media_path.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp', '.tiff')):
        return [_load_image(media_path)]

    # Video processing
    cap = cv2.VideoCapture(media_url)
    if not cap.isOpened():
        logger.error(f"Cannot open video: {media_url}")
        return []

    try:
        fps = cap.get(cv2.CAP_PROP_FPS)
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        duration_sec = total_frames / fps if fps > 0 else 0

        logger.info(f"Video: {total_frames} frames, {fps:.1f} FPS, {duration_sec:.1f}s")

        # Parse sampling policy
        policy = sampling_policy or {"type": "uniform", "interval_sec": 5}
        policy_type = policy.get("type", "uniform")

        if policy_type == "uniform":
            interval_sec = policy.get("interval_sec", 5)
            frame_interval = max(1, int(fps * interval_sec))
        elif policy_type == "fixed_count":
            target_count = min(policy.get("count", 10), max_frames)
            frame_interval = max(1, total_frames // target_count)
        else:
            frame_interval = max(1, int(fps * 5))

        frames = []
        frame_idx = 0
        while len(frames) < max_frames:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % frame_interval == 0:
                timestamp_ms = int((frame_idx / fps) * 1000) if fps > 0 else frame_idx * 1000
                frames.append((frame, timestamp_ms))

            frame_idx += 1

        logger.info(f"Sampled {len(frames)} frames from video")
        return frames

    finally:
        cap.release()


def _load_image(image_path: str) -> Tuple[np.ndarray, int]:
    """Load single image file."""
    frame = cv2.imread(image_path)
    if frame is None:
        raise ValueError(f"Cannot load image: {image_path}")
    return (frame, 0)