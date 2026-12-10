"""Region mapping for detection distribution - DEC-013: center_point default policy."""

from __future__ import annotations

from typing import Any

from app.core.logging import get_logger
from app.schemas.vision import Detection, RegionConfig, RegionStats

logger = get_logger("region_mapper")


def map_to_regions(
    detections: list[Detection],
    region_configs: list[RegionConfig],
) -> list[Detection]:
    """
    Assign detections to user-defined regions based on configured overlap policy.

    DEC-013: Default policy is `center_point` — detection belongs to the region
    containing its bounding box center `(x, y)`.
    """
    if not region_configs or not detections:
        return detections

    from shapely.geometry import Point
    from shapely.geometry import box as shapely_box

    regions: list[tuple[str, str, Any, str]] = []
    for rc in region_configs:
        poly = _build_polygon(rc)
        if poly is not None:
            regions.append((rc.region_id, rc.name, poly, rc.overlap_policy))

    for det in detections:
        point = Point(det.bbox.x, det.bbox.y)
        det_box = shapely_box(
            det.bbox.x - det.bbox.w / 2.0,
            det.bbox.y - det.bbox.h / 2.0,
            det.bbox.x + det.bbox.w / 2.0,
            det.bbox.y + det.bbox.h / 2.0,
        )

        assigned_id: str | None = None
        assigned_name: str | None = None
        best_inter_area = 0.0

        for region_id, region_name, poly, policy in regions:
            if policy in {"center_point", "multi_membership"}:
                if poly.covers(point):
                    assigned_id = region_id
                    assigned_name = region_name
                    break
            elif policy == "max_intersection":
                inter_area = float(poly.intersection(det_box).area)
                if inter_area > best_inter_area:
                    best_inter_area = inter_area
                    assigned_id = region_id
                    assigned_name = region_name

        det.region_id = assigned_id or "unassigned"
        det.region_name = assigned_name or "unassigned"

    return detections


def aggregate_region_stats(
    detections: list[Detection],
    region_configs: list[RegionConfig] | None = None,
) -> list[RegionStats]:
    """Aggregate detection counts and density ratios per configured region."""
    if not region_configs:
        return []

    total = len(detections)
    if total == 0:
        return [
            RegionStats(region_id=rc.region_id, region_name=rc.name, count=0, ratio=0.0)
            for rc in region_configs
        ]

    counts: dict[str, int] = {}
    for det in detections:
        rid = det.region_id or "unassigned"
        counts[rid] = counts.get(rid, 0) + 1

    stats = [
        RegionStats(
            region_id=rc.region_id,
            region_name=rc.name,
            count=counts.get(rc.region_id, 0),
            ratio=counts.get(rc.region_id, 0) / total,
        )
        for rc in region_configs
    ]

    unassigned = counts.get("unassigned", 0)
    if unassigned > 0:
        stats.append(
            RegionStats(
                region_id="unassigned",
                region_name="unassigned",
                count=unassigned,
                ratio=unassigned / total,
            )
        )

    return stats


def _build_polygon(region: RegionConfig) -> Any:
    """Build shapely Polygon from normalized `polygon` or center-based `rect`."""
    from shapely.geometry import Polygon
    from shapely.geometry import box as shapely_box

    try:
        if region.polygon and len(region.polygon) >= 3:
            coords = [(float(p[0]), float(p[1])) for p in region.polygon]
            return Polygon(coords)
        if region.rect and len(region.rect) == 4:
            x, y, w, h = (float(v) for v in region.rect)
            return shapely_box(x - w / 2.0, y - h / 2.0, x + w / 2.0, y + h / 2.0)
    except Exception as exc:
        logger.error(f"Failed to build polygon for region {region.region_id}: {exc}")
    return None
