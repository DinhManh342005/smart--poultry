"""Object detection pipeline - pure functions for testing."""

from __future__ import annotations

from collections import defaultdict
from typing import TYPE_CHECKING, Any

from app.core.config import settings
from app.core.logging import get_logger
from app.schemas.vision import BBox, Detection

if TYPE_CHECKING:
    import numpy as np

logger = get_logger("detector")


def _normalize_class_label(raw_name: str, num_model_classes: int) -> str | None:
    """
    Normalize model class label and filter non-poultry classes.

    Single-class fine-tuned chicken detectors (e.g. IceKhoffi ChickSense / YOLOv11s)
    often export class 0 as `'0'`; normalize that to `'chicken'`.
    Multi-class models (e.g. COCO) are filtered to `settings.allowed_detection_classes`.
    """
    cleaned = raw_name.strip().lower()
    if num_model_classes == 1 and cleaned in {"0", "chicken", "broiler", "poultry", "hen"}:
        return "chicken"

    allowed = {c.lower() for c in settings.allowed_detection_classes}
    if cleaned not in allowed:
        return None
    if cleaned == "0":
        return "chicken"
    return cleaned


def detect_objects(
    model: Any,
    frame: np.ndarray,
    frame_index: int,
    timestamp_ms: int,
    confidence_threshold: float,
    image_width: int,
    image_height: int,
) -> list[Detection]:
    """Run object detection on a single BGR frame and return normalized Detections."""
    if model is None:
        logger.warning("Model is None, returning empty detections")
        return []

    results = model(
        frame,
        verbose=False,
        conf=confidence_threshold,
        iou=settings.default_iou_threshold,
        imgsz=settings.yolo_inference_imgsz,
    )

    names_map: dict[int, str] = getattr(model, "names", {0: "chicken"})
    num_classes = len(names_map) if isinstance(names_map, dict) else 1

    detections: list[Detection] = []
    for result in results:
        boxes = result.boxes
        if boxes is None:
            continue

        for box in boxes:
            cls_id = int(box.cls.item())
            raw_name = (
                str(names_map.get(cls_id, f"class_{cls_id}"))
                if isinstance(names_map, dict)
                else "chicken"
            )
            norm_label = _normalize_class_label(raw_name, num_classes)
            if norm_label is None:
                continue

            conf = float(box.conf.item())
            xywhn = box.xywhn[0].detach().cpu().numpy().tolist()
            x, y, w, h = (float(xywhn[0]), float(xywhn[1]), float(xywhn[2]), float(xywhn[3]))

            if not (0.0 <= x <= 1.0 and 0.0 <= y <= 1.0 and 0.0 < w <= 1.0 and 0.0 < h <= 1.0):
                logger.warning(f"Skipping out-of-bounds normalized bbox: [{x}, {y}, {w}, {h}]")
                continue

            detections.append(
                Detection(
                    class_id=0 if norm_label == "chicken" else cls_id,
                    class_name=norm_label,
                    confidence=conf,
                    bbox=BBox(x=x, y=y, w=w, h=h),
                    frame_index=frame_index,
                    timestamp_ms=timestamp_ms,
                    image_width=image_width,
                    image_height=image_height,
                )
            )

    logger.debug(f"Frame {frame_index}: {len(detections)} detections")
    return detections


def non_max_suppression(
    detections: list[Detection],
    iou_threshold: float = 0.45,
) -> list[Detection]:
    """Apply class-wise Non-Maximum Suppression to Detections."""
    if not detections:
        return []

    by_class: dict[int, list[Detection]] = defaultdict(list)
    for det in detections:
        by_class[det.class_id].append(det)

    filtered: list[Detection] = []
    for dets in by_class.values():
        ordered = sorted(dets, key=lambda d: d.confidence, reverse=True)
        keep: list[Detection] = []
        for det in ordered:
            if all(_iou(det.bbox, kept.bbox) <= iou_threshold for kept in keep):
                keep.append(det)
        filtered.extend(keep)

    return filtered


def _iou(box1: BBox, box2: BBox) -> float:
    """Calculate Intersection-over-Union between two normalized center-based boxes."""
    x1_1, y1_1 = box1.x - box1.w / 2.0, box1.y - box1.h / 2.0
    x2_1, y2_1 = box1.x + box1.w / 2.0, box1.y + box1.h / 2.0

    x1_2, y1_2 = box2.x - box2.w / 2.0, box2.y - box2.h / 2.0
    x2_2, y2_2 = box2.x + box2.w / 2.0, box2.y + box2.h / 2.0

    xi1, yi1 = max(x1_1, x1_2), max(y1_1, y1_2)
    xi2, yi2 = min(x2_1, x2_2), min(y2_1, y2_2)

    if xi2 <= xi1 or yi2 <= yi1:
        return 0.0

    inter = (xi2 - xi1) * (yi2 - yi1)
    area1 = (x2_1 - x1_1) * (y2_1 - y1_1)
    area2 = (x2_2 - x1_2) * (y2_2 - y1_2)
    union = area1 + area2 - inter
    return inter / union if union > 0 else 0.0
