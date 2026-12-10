"""ChickSense-style annotated frame renderer (bounding boxes, dense clusters, regions, HUD)."""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from pathlib import Path

    import numpy as np

    from app.schemas.vision import DenseCluster, Detection, RegionConfig

# BGR color palette inspired by IceKhoffi/ChickSense
_COLOR_DETECTED = (0, 220, 0)  # Green for normal spaced chickens
_COLOR_DENSE = (0, 140, 255)  # Orange for chickens inside a dense cluster
_COLOR_REGION = (255, 210, 0)  # Cyan-blue for configured region boundaries
_COLOR_HUD_BG = (24, 28, 36)  # Dark slate HUD banner
_COLOR_HUD_TEXT = (245, 248, 250)


def sanitize_job_id(job_id: str) -> str:
    """Sanitize `job_id` into a safe filename stem preventing path traversal."""
    cleaned = re.sub(r"[^a-zA-Z0-9_.-]", "_", job_id).strip("._")
    return (cleaned or "job")[:64]


def _is_in_cluster(det: Detection, clusters: list[DenseCluster]) -> bool:
    """Return True if detection center lies within any detected dense cluster."""
    for cluster in clusters:
        dx = det.bbox.x - cluster.centroid_x
        dy = det.bbox.y - cluster.centroid_y
        dist = (dx * dx + dy * dy) ** 0.5
        if dist <= cluster.spread_radius + 1e-3:
            return True
    return False


def render_annotated_frame(
    frame: np.ndarray,
    detections: list[Detection],
    clusters: list[DenseCluster],
    region_configs: list[RegionConfig] | None = None,
    model_name: str = "chicken_yolov11s",
) -> np.ndarray:
    """Draw regions, chicken boxes, DBSCAN piling clusters, and summary HUD onto a frame copy."""
    import cv2
    import numpy as np

    canvas = frame.copy()
    img_h, img_w = int(canvas.shape[0]), int(canvas.shape[1])

    # 1. Draw configured regions if provided
    if region_configs:
        for rc in region_configs:
            if rc.rect and len(rc.rect) == 4:
                rx, ry, rw, rh = rc.rect
                x1 = int((rx - rw / 2.0) * img_w)
                y1 = int((ry - rh / 2.0) * img_h)
                x2 = int((rx + rw / 2.0) * img_w)
                y2 = int((ry + rh / 2.0) * img_h)
                cv2.rectangle(canvas, (x1, y1), (x2, y2), _COLOR_REGION, 2)
                cv2.putText(
                    canvas,
                    rc.name,
                    (max(4, x1 + 6), max(20, y1 + 20)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    _COLOR_REGION,
                    2,
                    cv2.LINE_AA,
                )
            elif rc.polygon and len(rc.polygon) >= 3:
                pts = np.array(
                    [[int(p[0] * img_w), int(p[1] * img_h)] for p in rc.polygon],
                    dtype=np.int32,
                )
                cv2.polylines(canvas, [pts], isClosed=True, color=_COLOR_REGION, thickness=2)
                cv2.putText(
                    canvas,
                    rc.name,
                    (int(pts[0][0]) + 6, max(20, int(pts[0][1]) + 20)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    _COLOR_REGION,
                    2,
                    cv2.LINE_AA,
                )

    # 2. Draw chicken bounding boxes (orange if in dense cluster, green otherwise)
    for det in detections:
        x1, y1, x2, y2 = det.bbox.to_pixel(img_w, img_h)
        in_dense = _is_in_cluster(det, clusters)
        color = _COLOR_DENSE if in_dense else _COLOR_DETECTED
        cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)

    # 3. Highlight DBSCAN dense piling clusters
    diag = (img_w * img_w + img_h * img_h) ** 0.5
    for cluster in clusters:
        cx = int(cluster.centroid_x * img_w)
        cy = int(cluster.centroid_y * img_h)
        radius_px = max(18, int(cluster.spread_radius * diag * 0.65))
        cv2.circle(canvas, (cx, cy), radius_px, _COLOR_DENSE, 2, cv2.LINE_AA)
        label = f"Cluster #{cluster.cluster_id} ({cluster.member_count})"
        cv2.putText(
            canvas,
            label,
            (max(6, cx - radius_px), max(22, cy - radius_px - 6)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            _COLOR_DENSE,
            2,
            cv2.LINE_AA,
        )

    # 4. Top-left ChickSense-style summary HUD
    hud_text = (
        f"Chickens: {len(detections)} | Dense Clusters: {len(clusters)} | Model: {model_name}"
    )
    (tw, th), _ = cv2.getTextSize(hud_text, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
    pad = 10
    cv2.rectangle(canvas, (8, 8), (16 + tw + pad, 16 + th + pad), _COLOR_HUD_BG, -1)
    cv2.putText(
        canvas,
        hud_text,
        (14, 14 + th),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        _COLOR_HUD_TEXT,
        2,
        cv2.LINE_AA,
    )

    return canvas


def save_annotated_frame(
    annotated_frame: np.ndarray,
    output_dir: Path,
    job_id: str,
    frame_index: int,
) -> Path:
    """Write annotated JPEG artifact to `output_dir` and return the saved file Path."""
    import cv2

    output_dir.mkdir(parents=True, exist_ok=True)
    safe_stem = sanitize_job_id(job_id)
    out_path = output_dir / f"{safe_stem}_frame_{frame_index:03d}.jpg"
    cv2.imwrite(str(out_path), annotated_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
    return out_path
