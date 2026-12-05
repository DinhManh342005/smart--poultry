# ADR-013: Vision Region Overlap Policy

**Status:** Accepted
**Date:** 2026-12-05
**Deciders:** AI Lead (TV1), Tech Lead (TV2)

## Context

Computer vision pipeline divides image into user-defined regions (zones) for chicken distribution counting. A detection (bounding box) can overlap multiple regions. Need a deterministic policy for region assignment.

Options:
1. **Center Point** — Assign to region containing box center
2. **Max Intersection** — Assign to region with largest IoU/intersection area
3. **Multi-Membership** — Count in all overlapping regions (fractional or full)
4. **Priority Order** — Regions have priority; first match wins

## Decision

**Use Center Point policy as default.**

- Detection assigned to region containing its bounding box center point `(x, y)`
- If center outside all regions → `unassigned`
- Configurable per region via `overlap_policy` field (future extension)

## Consequences

### Positive
- **Simple, deterministic** — Single point-in-polygon test, O(1) per detection
- **Fast** — No area computation, no IoU calculation
- **Intuitive** — "Where is the chicken?" → center of its box
- **Consistent** — Same detection always maps to same region
- **Matches AI_SPEC** — Spec §4 says "select and document before implementation"

### Negative
- **Edge cases** — Large box spanning regions assigned to only one
- **Small boxes near boundary** — Sensitive to center position
- **Not area-aware** — Doesn't consider how much of box is in each region

## Implementation

```python
# app/pipelines/vision/region_mapper.py
def map_to_regions(detections, region_configs):
    for det in detections:
        center = Point(det.bbox.x, det.bbox.y)
        for region in region_configs:
            if region.polygon.contains(center):
                det.region_id = region.region_id
                break
        else:
            det.region_id = "unassigned"
```

Region config schema (`app/schemas/vision.py`):
```python
class RegionConfig(BaseModel):
    region_id: str
    name: str
    polygon: List[List[float]]  # [[x,y], ...] normalized
    # or rect: [x, y, w, h] normalized (center-based)
    overlap_policy: Literal["center_point", "max_intersection", "multi_membership"] = "center_point"
```

## Alternatives Considered

| Policy | Verdict |
|--------|---------|
| Max Intersection | Rejected — Computationally heavier, marginal benefit for poultry layout |
| Multi-Membership | Rejected — Double-counts chickens, complicates total count |
| Priority Order | Rejected — Adds complexity, center point is natural priority |

## Future Extension

If overlapping regions become common (e.g., nested zones), add `max_intersection` as configurable option per region. Default remains `center_point`.

## References

- AI_SPECIFICATION.md §4 (Computer vision pipeline, Region configuration)
- API_CONTRACT.md → `/internal/v1/vision/detect` response `region_distribution`