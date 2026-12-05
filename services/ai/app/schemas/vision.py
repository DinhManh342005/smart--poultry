"""Computer Vision schemas - detection, region distribution."""

from typing import List, Optional, Literal
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.common import BaseAIResponse


class BBox(BaseModel):
    """Bounding box in normalized coordinates [0, 1]."""
    model_config = ConfigDict(extra="forbid")

    x: float = Field(..., ge=0.0, le=1.0, description="Center x normalized")
    y: float = Field(..., ge=0.0, le=1.0, description="Center y normalized")
    w: float = Field(..., gt=0.0, le=1.0, description="Width normalized")
    h: float = Field(..., gt=0.0, le=1.0, description="Height normalized")

    def to_pixel(self, img_w: int, img_h: int) -> List[int]:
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


class RegionConfig(BaseModel):
    """User-defined image region for distribution counting."""
    model_config = ConfigDict(extra="forbid")

    region_id: str = Field(..., description="Unique region identifier")
    name: str = Field(..., description="Display name, e.g., 'left', 'center', 'right'")
    # Normalized coordinates [0, 1] - polygon or rectangle
    polygon: Optional[List[List[float]]] = Field(None, description="Polygon vertices [[x,y], ...] normalized")
    rect: Optional[List[float]] = Field(None, description="Rectangle [x, y, w, h] normalized (center-based)")

    # Overlap policy: how to assign detection overlapping multiple regions
    overlap_policy: Literal["center_point", "max_intersection", "multi_membership"] = Field(
        default="center_point", description="DEC-013: center_point (default)"
    )


class RegionStats(BaseModel):
    """Detection statistics per region."""
    model_config = ConfigDict(extra="forbid")

    region_id: str
    region_name: str
    count: int = Field(..., ge=0, description="Number of detections in this region")
    ratio: float = Field(..., ge=0.0, le=1.0, description="Ratio of total detections")


class SampledFrameStats(BaseModel):
    """Aggregated stats for a sampled frame."""
    model_config = ConfigDict(extra="forbid")

    frame_index: int
    timestamp_ms: int
    total_detections: int
    detections: List[Detection]
    region_stats: List[RegionStats]


class AnalyzeImageRequest(BaseModel):
    """Request for image/video analysis."""
    model_config = ConfigDict(extra="forbid")

    job_id: str = Field(..., description="Backend job ID for tracking")
    media_url: str = Field(..., description="Pre-signed URL or accessible path to image/video")
    sampling_policy: Optional[dict] = Field(
        default=None,
        description="Frame sampling config: {'type': 'uniform', 'interval_sec': 5, 'max_frames': 10}"
    )
    confidence_threshold: float = Field(default=0.25, ge=0.0, le=1.0)
    region_config: Optional[List[RegionConfig]] = Field(default=None, description="Zone configuration for distribution")


class AnalyzeImageResponse(BaseAIResponse):
    """Response for image/video analysis."""
    task_type: Literal["DETECTION"] = "DETECTION"
    result: "VisionResult"


class VisionResult(BaseModel):
    """Structured vision analysis result."""
    model_config = ConfigDict(extra="forbid")

    detections: List[Detection] = Field(default_factory=list, description="All detections across sampled frames")
    sampled_frame_stats: List[SampledFrameStats] = Field(default_factory=list, description="Per-frame breakdown")
    count_per_frame: List[int] = Field(default_factory=list, description="Detection count per sampled frame")
    region_distribution: List[RegionStats] = Field(default_factory=list, description="Aggregated region stats")
    processing_time_ms: int = Field(..., ge=0, description="Total inference + processing time")
    frames_processed: int = Field(..., ge=0, description="Number of frames actually processed")
    media_width: int = Field(..., gt=0)
    media_height: int = Field(..., gt=0)
    media_duration_sec: Optional[float] = Field(None, ge=0, description="Video duration if applicable")


# Forward reference resolution
AnalyzeImageResponse.model_rebuild()