"""Vision analysis service - orchestrates detection pipeline."""

from datetime import datetime
from typing import List, Optional
import uuid
import logging

from app.schemas.vision import (
    AnalyzeImageRequest, AnalyzeImageResponse,
    VisionResult, Detection, SampledFrameStats, RegionStats, BBox
)
from app.schemas.common import BaseAIResponse, ModelInfo, WarningInfo
from app.pipelines.vision.detector import detect_objects
from app.pipelines.vision.region_mapper import map_to_regions, aggregate_region_stats
from app.pipelines.vision.frame_sampler import sample_frames
from app.services.model_registry import model_registry
from app.core.errors import ModelNotLoadedError, MediaProcessingError, InferenceError
from app.core.logging import get_logger

logger = get_logger("vision_service")


class VisionService:
    """Orchestrates vision analysis pipeline."""

    async def analyze(self, request: AnalyzeImageRequest) -> AnalyzeImageResponse:
        """Main entry point for vision analysis."""
        request_id = str(uuid.uuid4())
        start_time = datetime.utcnow()

        try:
            # Load model
            model = model_registry.get_yolo()
            if model is None:
                # Mock mode for development
                return self._mock_response(request, request_id, start_time)

            # Sample frames from video or use single image
            frames = await sample_frames(
                request.media_url,
                request.sampling_policy,
                request.max_frames_per_video if hasattr(request, 'max_frames_per_video') else 50
            )

            if not frames:
                raise MediaProcessingError("No frames extracted from media", request_id)

            # Run detection on each frame
            all_detections = []
            frame_stats = []

            for frame_idx, (frame, timestamp_ms) in enumerate(frames):
                detections = detect_objects(
                    model=model,
                    frame=frame,
                    frame_index=frame_idx,
                    timestamp_ms=timestamp_ms,
                    confidence_threshold=request.confidence_threshold,
                    image_width=frame.shape[1],
                    image_height=frame.shape[0],
                )
                all_detections.extend(detections)

                # Region mapping
                if request.region_config:
                    detections = map_to_regions(detections, request.region_config)

                frame_stats.append(SampledFrameStats(
                    frame_index=frame_idx,
                    timestamp_ms=timestamp_ms,
                    total_detections=len(detections),
                    detections=detections,
                    region_stats=aggregate_region_stats(detections, request.region_config) if request.region_config else []
                ))

            # Aggregate region distribution
            region_distribution = []
            if request.region_config:
                region_distribution = aggregate_region_stats(all_detections, request.region_config)

            processing_time = int((datetime.utcnow() - start_time).total_seconds() * 1000)

            result = VisionResult(
                detections=all_detections,
                sampled_frame_stats=frame_stats,
                count_per_frame=[fs.total_detections for fs in frame_stats],
                region_distribution=region_distribution,
                processing_time_ms=processing_time,
                frames_processed=len(frames),
                media_width=frames[0][0].shape[1] if frames else 0,
                media_height=frames[0][0].shape[0] if frames else 0,
            )

            return AnalyzeImageResponse(
                request_id=request_id,
                task_type="DETECTION",
                model_name="yolov8n",
                model_version=model_registry.get_version("yolo"),
                generated_at=datetime.utcnow(),
                result_schema_version="1.0",
                result=result,
                warnings=[],
            )

        except (ModelNotLoadedError, MediaProcessingError, InferenceError):
            raise
        except Exception as e:
            logger.error(f"Vision analysis failed: {e}", exc_info=True)
            raise InferenceError(str(e), "yolov8n", request_id)

    def _mock_response(self, request: AnalyzeImageRequest, request_id: str, start_time: datetime) -> AnalyzeImageResponse:
        """Mock response for development without model."""
        from app.schemas.vision import VisionResult, RegionStats

        processing_time = int((datetime.utcnow() - start_time).total_seconds() * 1000)

        return AnalyzeImageResponse(
            request_id=request_id,
            task_type="DETECTION",
            model_name="yolov8n",
            model_version="mock",
            generated_at=datetime.utcnow(),
            result_schema_version="1.0",
            result=VisionResult(
                detections=[],
                sampled_frame_stats=[],
                count_per_frame=[],
                region_distribution=[],
                processing_time_ms=processing_time,
                frames_processed=0,
                media_width=640,
                media_height=480,
            ),
            warnings=[WarningInfo(code="MOCK_MODE", message="Running in mock mode - no model loaded")],
        )


vision_service = VisionService()