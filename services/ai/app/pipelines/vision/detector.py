"""Object detection pipeline - pure functions for testing."""

from typing import List, Tuple
import numpy as np
import cv2
import logging

from app.schemas.vision import Detection, BBox
from app.core.logging import get_logger

logger = get_logger("detector")


def detect_objects(
    model,
    frame: np.ndarray,
    frame_index: int,
    timestamp_ms: int,
    confidence_threshold: float,
    image_width: int,
    image_height: int,
) -> List[Detection]:
    """
    Run object detection on a single frame.

    Args:
        model: Loaded YOLO model
        frame: BGR image array (H, W, 3)
        frame_index: Frame index in video
        timestamp_ms: Timestamp in milliseconds
        confidence_threshold: Minimum confidence for detection
        image_width: Frame width in pixels
        image_height: Frame height in pixels

    Returns:
        List of Detection objects with normalized bounding boxes
    """
    if model is None:
        logger.warning("Model is None, returning empty detections")
        return []

    try:
        # Run inference
        results = model(frame, verbose=False, conf=confidence_threshold)

        detections = []
        for result in results:
            boxes = result.boxes
            if boxes is None:
                continue

            for box in boxes:
                # Get class and confidence
                cls_id = int(box.cls.item())
                cls_name = model.names.get(cls_id, f"class_{cls_id}")
                conf = float(box.conf.item())

                # Get normalized bbox [x_center, y_center, width, height]
                xywhn = box.xywhn[0].cpu().numpy()  # normalized
                x, y, w, h = xywhn.tolist()

                # Validate bbox
                if not (0 <= x <= 1 and 0 <= y <= 1 and 0 < w <= 1 and 0 < h <= 1):
                    logger.warning(f"Invalid normalized bbox: [{x}, {y}, {w}, {h}]")
                    continue

                detection = Detection(
                    class_id=cls_id,
                    class_name=cls_name,
                    confidence=conf,
                    bbox=BBox(x=x, y=y, w=w, h=h),
                    frame_index=frame_index,
                    timestamp_ms=timestamp_ms,
                    image_width=image_width,
                    image_height=image_height,
                )
                detections.append(detection)

        logger.debug(f"Frame {frame_index}: {len(detections)} detections")
        return detections

    except Exception as e:
        logger.error(f"Detection failed on frame {frame_index}: {e}")
        raise


def non_max_suppression(
    detections: List[Detection],
    iou_threshold: float = 0.45,
) -> List[Detection]:
    """Apply NMS to detections (if model doesn't do it)."""
    if not detections:
        return []

    # Group by class
    from collections import defaultdict
    by_class = defaultdict(list)
    for det in detections:
        by_class[det.class_id].append(det)

    filtered = []
    for cls_id, dets in by_class.items():
        # Sort by confidence
        dets.sort(key=lambda d: d.confidence, reverse=True)

        keep = []
        for det in dets:
            overlap = False
            for kept in keep:
                if _iou(det.bbox, kept.bbox) > iou_threshold:
                    overlap = True
                    break
            if not overlap:
                keep.append(det)
        filtered.extend(keep)

    return filtered


def _iou(box1: BBox, box2: BBox) -> float:
    """Calculate IoU between two normalized boxes."""
    # Convert to x1, y1, x2, y2
    def to_corners(b: BBox):
        x1 = b.x - b.w / 2
        y1 = b.y - b.h / 2
        x2 = b.x + b.w / 2
        y2 = b.y + b.h / 2
        return x1, y1, x2, y2

    x1_1, y1_1, x2_1, y2_1 = to_corners(box1)
    x1_2, y1_2, x2_2, y2_2 = to_corners(box2)

    # Intersection
    xi1 = max(x1_1, x1_2)
    yi1 = max(y1_1, y1_2)
    xi2 = min(x2_1, x2_2)
    yi2 = min(y2_1, y2_2)

    if xi2 <= xi1 or yi2 <= yi1:
        return 0.0

    inter = (xi2 - xi1) * (yi2 - yi1)
    area1 = (x2_1 - x1_1) * (y2_1 - y1_1)
    area2 = (x2_2 - x1_2) * (y2_2 - y1_2)
    union = area1 + area2 - inter

    return inter / union if union > 0 else 0.0