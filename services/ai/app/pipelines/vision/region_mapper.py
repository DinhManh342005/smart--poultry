"""Region mapping for detection distribution - DEC-013: center_point policy."""

from typing import List, Optional
import numpy as np
from shapely.geometry import Polygon, Point, box as shapely_box

from app.schemas.vision import Detection, RegionConfig, RegionStats
from app.core.logging import get_logger

logger = get_logger("region_mapper")


def map_to_regions(
    detections: List[Detection],
    region_configs: List[RegionConfig],
) -> List[Detection]:
    """
    Assign detections to regions based on overlap policy.

    DEC-013: Default policy is 'center_point' - detection belongs to region
    containing its center point. If multiple, first match wins.
    """
    if not region_configs:
        return detections

    # Build region polygons
    regions = []
    for rc in region_configs:
        poly = _build_polygon(rc)
        if poly:
            regions.append((rc.region_id, rc.region_name, poly, rc.overlap_policy))

    # Assign each detection
    for det in detections:
        center_x = det.bbox.x
        center_y = det.bbox.y
        point = Point(center_x, center_y)

        assigned = False
        for region_id, region_name, poly, policy in regions:
            if policy == "center_point":
                if poly.contains(point):
                    det.region_id = region_id
                    det.region_name = region_name
                    assigned = True
                    break
            elif policy == "max_intersection":
                # Compute intersection area with bbox
                det_box = shapely_box(
                    det.bbox.x - det.bbox.w / 2,
                    det.bbox.y - det.bbox.h / 2,
                    det.bbox.x + det.bbox.w / 2,
                    det.bbox.y + det.bbox.h / 2,
                )
                inter = poly.intersection(det_box).area
                if inter > 0:
                    # Track max intersection (simplified - first with intersection)
                    det.region_id = region_id
                    det.region_name = region_name
                    assigned = True
                    break
            elif policy == "multi_membership":
                if poly.contains(point):
                    # Could assign multiple - for now first match
                    det.region_id = region_id
                    det.region_name = region_name
                    assigned = True
                    break

        if not assigned:
            det.region_id = "unassigned"
            det.region_name = "unassigned"

    return detections


def aggregate_region_stats(
    detections: List[Detection],
    region_configs: Optional[List[RegionConfig]] = None,
) -> List[RegionStats]:
    """Aggregate detection counts per region."""
    if not region_configs:
        return []

    total = len(detections)
    if total == 0:
        return [
            RegionStats(region_id=rc.region_id, region_name=rc.name, count=0, ratio=0.0)
            for rc in region_configs
        ]

    counts = {}
    for det in detections:
        rid = getattr(det, 'region_id', 'unassigned')
        counts[rid] = counts.get(rid, 0) + 1

    stats = []
    for rc in region_configs:
        count = counts.get(rc.region_id, 0)
        stats.append(RegionStats(
            region_id=rc.region_id,
            region_name=rc.name,
            count=count,
            ratio=count / total if total > 0 else 0.0,
        ))

    # Add unassigned if any
    unassigned = counts.get('unassigned', 0)
    if unassigned > 0:
        stats.append(RegionStats(
            region_id="unassigned",
            region_name="unassigned",
            count=unassigned,
            ratio=unassigned / total,
        ))

    return stats


def _build_polygon(region: RegionConfig) -> Optional[Polygon]:
    """Build shapely Polygon from region config."""
    try:
        if region.polygon:
            # Polygon: list of [x, y] normalized coordinates
            coords = [(p[0], p[1]) for p in region.polygon]
            return Polygon(coords)
        elif region.rect:
            # Rectangle: [x, y, w, h] normalized (center-based)
            x, y, w, h = region.rect
            return shapely_box(x - w/2, y - h/2, x + w/2, y + h/2)
    except Exception as e:
        logger.error(f"Failed to build polygon for region {region.region_id}: {e}")
    return None