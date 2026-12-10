"""Computer Vision schemas - detection, region distribution, and dense clustering."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import BaseAIResponse


class BBox(BaseModel):
    """Bounding box in normalized coordinates [0, 1]."""

    model_config = ConfigDict(extra="forbid")

    x: float = Field(..., ge=0.0, le=1.0, description="Center x normalized")
    y: float = Field(..., ge=0.0, le=1.0, description="Center y normalized")
    w: float = Field(..., gt=0.0, le=1.0, description="Width normalized")
    h: float = Field(..., gt=0.0, le=1.0, description="Height normalized")

    def to_pixel(self, img_w: int, img_h: int) -> list[int]:
        """Convert to pixel coordinates [x1, y1, x2, y2]."""
        x1 = int((self.x - self.w / 2) * img_w)
        y1 = int((self.y - self.h / 2) * img_h)
        x2 = int((self.x + self.w / 2) * img_w)
        y2 = int((self.y + self.h / 2) * img_h)
        return [x1, y1, x2, y2]


class Detection(BaseModel):
    """Single object detection result."""

    model_config = ConfigDict(extra="forbid")

    class_id: int = Field(..., ge=0, description="Class index")
    class_name: str = Field(..., description="Class label, e.g., 'chicken'")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Detection confidence")
    bbox: BBox = Field(..., description="Normalized bounding box")
    frame_index: int = Field(..., ge=0, description="Frame index in video")
    timestamp_ms: int = Field(..., ge=0, description="Timestamp in milliseconds from video start")
    image_width: int = Field(..., gt=0, description="Source image/video width in pixels")
    image_height: int = Field(..., gt=0, description="Source image/video height in pixels")
    region_id: str | None = Field(
        default=None,
        description="Assigned region ID when region_config is provided",
    )
    region_name: str | None = Field(
        default=None,
        description="Assigned region display name when region_config is provided",
    )


class RegionConfig(BaseModel):
    """User-defined image region for distribution counting."""

    model_config = ConfigDict(extra="forbid")

    region_id: str = Field(..., description="Unique region identifier")
    name: str = Field(..., description="Display name, e.g., 'left', 'center', 'right'")
    polygon: list[list[float]] | None = Field(
        default=None,
        description="Polygon vertices [[x, y], ...] normalized",
    )
    rect: list[float] | None = Field(
        default=None,
        description="Rectangle [x, y, w, h] normalized (center-based)",
    )
    overlap_policy: Literal["center_point", "max_intersection", "multi_membership"] = Field(
        default="center_point",
        description="DEC-013: center_point (default)",
    )


class RegionStats(BaseModel):
    """Detection statistics per region."""

    model_config = ConfigDict(extra="forbid")

    region_id: str
    region_name: str
    count: int = Field(..., ge=0, description="Number of detections in this region")
    ratio: float = Field(..., ge=0.0, le=1.0, description="Ratio of total detections")


class DenseCluster(BaseModel):
    """Dense chicken cluster detected via DBSCAN (ChickSense piling/huddling signal)."""

    model_config = ConfigDict(extra="forbid")

    cluster_id: int = Field(..., ge=0, description="Cluster identifier within frame")
    frame_index: int = Field(..., ge=0, description="Frame index where cluster was detected")
    member_count: int = Field(..., ge=1, description="Number of chickens in this dense cluster")
    centroid_x: float = Field(..., ge=0.0, le=1.0, description="Normalized cluster center X")
    centroid_y: float = Field(..., ge=0.0, le=1.0, description="Normalized cluster center Y")
    spread_radius: float = Field(
        ...,
        ge=0.0,
        le=1.5,
        description="Max normalized distance from cluster centroid",
    )


class SampledFrameStats(BaseModel):
    """Aggregated stats for a sampled frame."""

    model_config = ConfigDict(extra="forbid")

    frame_index: int
    timestamp_ms: int
    total_detections: int
    detections: list[Detection]
    region_stats: list[RegionStats]
    dense_cluster_count: int = Field(
        default=0,
        ge=0,
        description="Number of dense chicken clusters detected on this frame",
    )


class AnalyzeImageRequest(BaseModel):
    """Request for image/video analysis."""

    model_config = ConfigDict(extra="forbid")

    job_id: str = Field(..., min_length=1, description="Backend job ID for tracking")
    media_url: str = Field(
        ...,
        min_length=1,
        description="Pre-signed URL or accessible path to image/video",
    )
    sampling_policy: dict[str, Any] | None = Field(
        default=None,
        description="Frame sampling config: {'type': 'uniform', 'interval_sec': 5}",
    )
    confidence_threshold: float = Field(default=0.25, ge=0.0, le=1.0)
    max_frames_per_video: int = Field(default=50, ge=1, le=200)
    save_annotated: bool = Field(
        default=False,
        description="Render and save ChickSense-style annotated frames to artifacts/annotated",
    )
    region_config: list[RegionConfig] | None = Field(
        default=None,
        description="Zone configuration for distribution",
    )


class VisionResult(BaseModel):
    """Structured vision analysis result."""

    model_config = ConfigDict(extra="forbid")

    detections: list[Detection] = Field(
        default_factory=list,
        description="All detections across sampled frames",
    )
    sampled_frame_stats: list[SampledFrameStats] = Field(
        default_factory=list,
        description="Per-frame breakdown",
    )
    count_per_frame: list[int] = Field(
        default_factory=list,
        description="Detection count per sampled frame",
    )
    region_distribution: list[RegionStats] = Field(
        default_factory=list,
        description="Aggregated region stats",
    )
    dense_clusters: list[DenseCluster] = Field(
        default_factory=list,
        description="DBSCAN-detected dense chicken clusters (piling indicator)",
    )
    annotated_artifacts: list[str] = Field(
        default_factory=list,
        description="Saved annotated frame paths when save_annotated=True",
    )
    processing_time_ms: int = Field(..., ge=0, description="Total inference + processing time")
    frames_processed: int = Field(..., ge=0, description="Number of frames actually processed")
    media_width: int = Field(..., gt=0)
    media_height: int = Field(..., gt=0)
    media_duration_sec: float | None = Field(
        default=None,
        ge=0,
        description="Video duration if applicable",
    )


class AnalyzeImageResponse(BaseAIResponse):
    """Response for image/video analysis."""

    task_type: Literal["DETECTION"] = "DETECTION"
    result: VisionResult
