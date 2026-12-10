"""Unit and API tests for Vision pipeline (detection, region mapping, DBSCAN clustering)."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from app.pipelines.vision.clustering import detect_dense_clusters
from app.pipelines.vision.detector import detect_objects, non_max_suppression
from app.pipelines.vision.region_mapper import aggregate_region_stats, map_to_regions
from app.schemas.vision import BBox, Detection, RegionConfig
from app.services.model_registry import model_registry

if TYPE_CHECKING:
    from pathlib import Path

    import pytest

client = TestClient(app)


class _FakeScalar:
    def __init__(self, value: float) -> None:
        self._value = value

    def item(self) -> float:
        return self._value


class _FakeTensorRow:
    def __init__(self, coords: list[float]) -> None:
        self._arr = np.array([coords], dtype=float)

    def __getitem__(self, idx: int) -> _FakeTensorRow:
        row = self._arr[idx]
        inst = _FakeTensorRow([0.0, 0.0, 0.0, 0.0])
        inst._arr = row
        return inst

    def detach(self) -> _FakeTensorRow:
        return self

    def cpu(self) -> _FakeTensorRow:
        return self

    def numpy(self) -> np.ndarray:
        return self._arr


class _FakeBox:
    def __init__(self, cls_id: int, conf: float, xywhn: list[float]) -> None:
        self.cls = _FakeScalar(float(cls_id))
        self.conf = _FakeScalar(conf)
        self.xywhn = _FakeTensorRow(xywhn)


class _FakeResult:
    def __init__(self, boxes: list[_FakeBox]) -> None:
        self.boxes = boxes


class _FakeYoloModel:
    """Deterministic stub satisfying Ultralytics call signature without GPU/weights."""

    def __init__(
        self,
        names: dict[int, str],
        boxes: list[_FakeBox],
    ) -> None:
        self.names = names
        self._boxes = boxes

    def __call__(self, _frame: np.ndarray, **kwargs: Any) -> list[_FakeResult]:
        conf_min = float(kwargs.get("conf", 0.25))
        kept = [b for b in self._boxes if b.conf.item() >= conf_min]
        return [_FakeResult(kept)]


def test_detector_normalizes_single_class_and_filters_non_poultry() -> None:
    """Single-class '0' maps to 'chicken'; multi-class 'person' is filtered out."""
    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    single_cls_model = _FakeYoloModel(
        names={0: "0"},
        boxes=[_FakeBox(0, 0.88, [0.25, 0.30, 0.10, 0.12])],
    )
    dets = detect_objects(single_cls_model, frame, 0, 0, 0.25, 640, 480)
    assert len(dets) == 1
    assert dets[0].class_name == "chicken"
    assert dets[0].class_id == 0

    multi_cls_model = _FakeYoloModel(
        names={0: "person", 14: "bird"},
        boxes=[
            _FakeBox(0, 0.95, [0.5, 0.5, 0.3, 0.6]),
            _FakeBox(14, 0.76, [0.2, 0.2, 0.1, 0.1]),
        ],
    )
    filtered = detect_objects(multi_cls_model, frame, 0, 0, 0.25, 640, 480)
    assert len(filtered) == 1
    assert filtered[0].class_name == "bird"


def test_nms_removes_overlapping_duplicate_boxes() -> None:
    """NMS keeps higher-confidence box when IoU exceeds threshold."""
    d1 = Detection(
        class_id=0,
        class_name="chicken",
        confidence=0.9,
        bbox=BBox(x=0.5, y=0.5, w=0.2, h=0.2),
        frame_index=0,
        timestamp_ms=0,
        image_width=640,
        image_height=480,
    )
    d2 = Detection(
        class_id=0,
        class_name="chicken",
        confidence=0.6,
        bbox=BBox(x=0.51, y=0.51, w=0.2, h=0.2),
        frame_index=0,
        timestamp_ms=0,
        image_width=640,
        image_height=480,
    )
    kept = non_max_suppression([d2, d1], iou_threshold=0.45)
    assert len(kept) == 1
    assert kept[0].confidence == 0.9


def test_region_mapper_and_dbscan_dense_clusters() -> None:
    """Region mapper assigns center_point regions without crashing and DBSCAN finds piling."""
    # 5 chickens tightly huddled in left zone, 1 isolated in right zone
    coords = [(0.15, 0.20), (0.17, 0.21), (0.16, 0.19), (0.18, 0.22), (0.14, 0.20), (0.80, 0.75)]
    detections = [
        Detection(
            class_id=0,
            class_name="chicken",
            confidence=0.85,
            bbox=BBox(x=cx, y=cy, w=0.06, h=0.06),
            frame_index=0,
            timestamp_ms=0,
            image_width=640,
            image_height=480,
        )
        for cx, cy in coords
    ]
    regions = [
        RegionConfig(region_id="left", name="Left Zone", rect=[0.25, 0.5, 0.5, 1.0]),
        RegionConfig(region_id="right", name="Right Zone", rect=[0.75, 0.5, 0.5, 1.0]),
    ]

    mapped = map_to_regions(detections, regions)
    stats = aggregate_region_stats(mapped, regions)
    by_id = {s.region_id: s for s in stats}
    assert by_id["left"].count == 5
    assert by_id["right"].count == 1

    clusters = detect_dense_clusters(mapped, frame_index=0, eps_norm=0.08, min_samples=4)
    assert len(clusters) == 1
    assert clusters[0].member_count == 5


def test_vision_detect_endpoint_with_stub_model(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """`POST /internal/v1/vision/detect` processes file:// image, regions, and dense clusters."""
    import cv2

    img_path = tmp_path / "coop.jpg"
    dummy_img = np.full((240, 320, 3), 120, dtype=np.uint8)
    cv2.imwrite(str(img_path), dummy_img)

    fake_boxes = [
        _FakeBox(0, 0.91, [0.20, 0.30, 0.08, 0.08]),
        _FakeBox(0, 0.89, [0.22, 0.31, 0.08, 0.08]),
        _FakeBox(0, 0.87, [0.21, 0.29, 0.08, 0.08]),
        _FakeBox(0, 0.86, [0.23, 0.32, 0.08, 0.08]),
    ]
    fake_model = _FakeYoloModel(names={0: "0"}, boxes=fake_boxes)
    monkeypatch.setattr(model_registry, "get_yolo", lambda: fake_model)

    from app.core.config import settings

    annot_dir = tmp_path / "annotated"
    monkeypatch.setattr(settings, "annotated_dir", annot_dir)

    resp = client.post(
        "/internal/v1/vision/detect",
        json={
            "job_id": "../job-test-01",
            "media_url": f"file://{img_path}",
            "confidence_threshold": 0.25,
            "save_annotated": True,
            "region_config": [
                {"region_id": "zone_a", "name": "Zone A", "rect": [0.25, 0.5, 0.5, 1.0]},
                {"region_id": "zone_b", "name": "Zone B", "rect": [0.75, 0.5, 0.5, 1.0]},
            ],
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["task_type"] == "DETECTION"
    assert body["result"]["count_per_frame"] == [4]
    assert len(body["result"]["dense_clusters"]) == 1
    assert body["result"]["region_distribution"][0]["count"] == 4
    assert len(body["result"]["annotated_artifacts"]) == 1
    saved_file = annot_dir / "job-test-01_frame_000.jpg"
    assert saved_file.exists()
    assert any(w["code"] == "DENSE_CLUSTERING_DETECTED" for w in body["warnings"])
