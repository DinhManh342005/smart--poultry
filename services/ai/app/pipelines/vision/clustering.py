"""ChickSense-inspired DBSCAN spatial density clustering for poultry piling detection."""

from __future__ import annotations

import numpy as np

from app.core.config import settings
from app.schemas.vision import DenseCluster, Detection


def detect_dense_clusters(
    detections: list[Detection],
    frame_index: int,
    eps_norm: float | None = None,
    min_samples: int | None = None,
) -> list[DenseCluster]:
    """
    Identify dense huddling/piling chicken clusters on a frame via DBSCAN.

    Adapted from `IceKhoffi/ChickSense` (`EPS_PX=60` on 640px ≈ `0.094` normalized,
    `MIN_NEIGHBORS=4`), generalized to resolution-independent normalized coordinates `[0, 1]`.
    """
    eff_eps = eps_norm if eps_norm is not None else settings.dbscan_eps_norm
    eff_min = min_samples if min_samples is not None else settings.dbscan_min_samples

    if len(detections) < eff_min:
        return []

    from sklearn.cluster import DBSCAN

    centers = np.array([[d.bbox.x, d.bbox.y] for d in detections], dtype=float)
    labels = DBSCAN(eps=eff_eps, min_samples=eff_min).fit_predict(centers)

    clusters: list[DenseCluster] = []
    unique_labels = sorted(int(lbl) for lbl in set(labels) if lbl >= 0)
    for cluster_id in unique_labels:
        member_pts = centers[labels == cluster_id]
        centroid = np.mean(member_pts, axis=0)
        cx = float(np.clip(centroid[0], 0.0, 1.0))
        cy = float(np.clip(centroid[1], 0.0, 1.0))
        dists = np.linalg.norm(member_pts - centroid, axis=1)
        radius = float(np.clip(np.max(dists), 0.0, 1.5))

        clusters.append(
            DenseCluster(
                cluster_id=cluster_id,
                frame_index=frame_index,
                member_count=int(len(member_pts)),
                centroid_x=round(cx, 4),
                centroid_y=round(cy, 4),
                spread_radius=round(radius, 4),
            )
        )

    return clusters
