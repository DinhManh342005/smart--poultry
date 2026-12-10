"""Vision analysis service - orchestrates chicken detection, region mapping, and clustering."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from app.core.config import settings
from app.core.errors import InferenceError, MediaProcessingError, ModelNotLoadedError
from app.core.logging import get_logger
from app.pipelines.vision.annotator import render_annotated_frame, save_annotated_frame
from app.pipelines.vision.clustering import detect_dense_clusters
from app.pipelines.vision.detector import detect_objects
from app.pipelines.vision.frame_sampler import sample_frames
from app.pipelines.vision.region_mapper import aggregate_region_stats, map_to_regions
from app.schemas.common import WarningInfo
from app.schemas.vision import (
    AnalyzeImageRequest,
    AnalyzeImageResponse,
    DenseCluster,
    Detection,
    SampledFrameStats,
    VisionResult,
)
from app.services.model_registry import model_registry

logger = get_logger("vision_service")


class VisionService:
    """Orchestrates computer vision pipeline (AI-CV-01, AI-CV-02, and DBSCAN clustering)."""

    async def analyze(self, request: AnalyzeImageRequest) -> AnalyzeImageResponse:
        """Analyze image or sampled video frames for chicken count, regions, and piling."""
        request_id = str(uuid.uuid4())
        start_time = datetime.now(UTC)

        try:
            model = model_registry.get_yolo()
            if model is None:
                return self._mock_response(request_id, start_time)

            frames, duration_sec = await sample_frames(
                media_url=request.media_url,
                sampling_policy=request.sampling_policy,
                max_frames=request.max_frames_per_video,
            )
            if not frames:
                raise MediaProcessingError("No frames extracted from media", request_id)

            all_detections: list[Detection] = []
            all_clusters: list[DenseCluster] = []
            annotated_paths: list[str] = []
            frame_stats: list[SampledFrameStats] = []
            active_model_name = model_registry.get_name("yolo")

            for frame_idx, (frame, timestamp_ms) in enumerate(frames):
                img_h, img_w = int(frame.shape[0]), int(frame.shape[1])
                detections = detect_objects(
                    model=model,
                    frame=frame,
                    frame_index=frame_idx,
                    timestamp_ms=timestamp_ms,
                    confidence_threshold=request.confidence_threshold,
                    image_width=img_w,
                    image_height=img_h,
                )

                if request.region_config:
                    detections = map_to_regions(detections, request.region_config)

                clusters = detect_dense_clusters(detections, frame_index=frame_idx)
                all_detections.extend(detections)
                all_clusters.extend(clusters)

                if request.save_annotated:
                    rendered = render_annotated_frame(
                        frame=frame,
                        detections=detections,
                        clusters=clusters,
                        region_configs=request.region_config,
                        model_name=active_model_name,
                    )
                    saved_path = save_annotated_frame(
                        annotated_frame=rendered,
                        output_dir=settings.annotated_dir,
                        job_id=request.job_id,
                        frame_index=frame_idx,
                    )
                    annotated_paths.append(str(saved_path))

                per_frame_regions = (
                    aggregate_region_stats(detections, request.region_config)
                    if request.region_config
                    else []
                )
                frame_stats.append(
                    SampledFrameStats(
                        frame_index=frame_idx,
                        timestamp_ms=timestamp_ms,
                        total_detections=len(detections),
                        detections=detections,
                        region_stats=per_frame_regions,
                        dense_cluster_count=len(clusters),
                    )
                )

            region_distribution = (
                aggregate_region_stats(all_detections, request.region_config)
                if request.region_config
                else []
            )

            warnings: list[WarningInfo] = []
            if all_clusters:
                max_cluster = max(c.member_count for c in all_clusters)
                warnings.append(
                    WarningInfo(
                        code="DENSE_CLUSTERING_DETECTED",
                        message=(
                            f"Detected {len(all_clusters)} dense chicken cluster(s) "
                            f"(largest cluster: {max_cluster} chickens)"
                        ),
                        details={
                            "cluster_count": len(all_clusters),
                            "largest_cluster_size": max_cluster,
                        },
                    )
                )

            elapsed_ms = int((datetime.now(UTC) - start_time).total_seconds() * 1000)
            first_frame = frames[0][0]
            result = VisionResult(
                detections=all_detections,
                sampled_frame_stats=frame_stats,
                count_per_frame=[fs.total_detections for fs in frame_stats],
                region_distribution=region_distribution,
                dense_clusters=all_clusters,
                annotated_artifacts=annotated_paths,
                processing_time_ms=max(0, elapsed_ms),
                frames_processed=len(frames),
                media_width=int(first_frame.shape[1]),
                media_height=int(first_frame.shape[0]),
                media_duration_sec=duration_sec,
            )

            return AnalyzeImageResponse(
                request_id=request_id,
                task_type="DETECTION",
                model_name=model_registry.get_name("yolo"),
                model_version=model_registry.get_version("yolo"),
                generated_at=datetime.now(UTC),
                result_schema_version="1.0",
                result=result,
                warnings=warnings,
            )
        except (ModelNotLoadedError, MediaProcessingError, InferenceError):
            raise
        except Exception as exc:
            logger.error(f"Vision analysis failed: {exc}", exc_info=True)
            raise InferenceError(
                str(exc),
                model_registry.get_name("yolo"),
                request_id,
            ) from exc

    def _mock_response(
        self,
        request_id: str,
        start_time: datetime,
    ) -> AnalyzeImageResponse:
        """Fallback mock response only when model weights are absent."""
        elapsed_ms = int((datetime.now(UTC) - start_time).total_seconds() * 1000)
        return AnalyzeImageResponse(
            request_id=request_id,
            task_type="DETECTION",
            model_name=model_registry.get_name("yolo"),
            model_version="mock",
            generated_at=datetime.now(UTC),
            result_schema_version="1.0",
            result=VisionResult(
                detections=[],
                sampled_frame_stats=[],
                count_per_frame=[],
                region_distribution=[],
                dense_clusters=[],
                processing_time_ms=max(0, elapsed_ms),
                frames_processed=0,
                media_width=640,
                media_height=480,
            ),
            warnings=[
                WarningInfo(
                    code="MOCK_MODE",
                    message="Running in mock mode - no YOLO weights loaded",
                )
            ],
        )


vision_service = VisionService()
