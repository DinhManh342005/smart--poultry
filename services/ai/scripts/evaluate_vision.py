#!/usr/bin/env python3
"""Vision model evaluation script - COCO mAP, counting MAE/RMSE, and crowded subset."""

from __future__ import annotations

import argparse
import json
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

import numpy as np

from app.core.config import settings
from app.core.logging import setup_logging
from app.pipelines.vision.detector import detect_objects, non_max_suppression
from app.services.model_registry import ModelRegistry

logger = setup_logging()


def load_coco_gt(annotation_file: Path) -> Any:
    """Load COCO ground truth annotations."""
    from pycocotools.coco import COCO

    return COCO(str(annotation_file))


def run_inference(
    model: Any,
    image_dir: Path,
    image_ids: list[int],
    coco_gt: Any,
) -> tuple[list[dict[str, Any]], float]:
    """Run chicken detector across evaluation images and return COCO predictions + median ms."""
    import cv2

    results: list[dict[str, Any]] = []
    latencies_ms: list[float] = []

    for img_id in image_ids:
        img_info = coco_gt.loadImgs(img_id)[0]
        img_path = image_dir / img_info["file_name"]
        if not img_path.exists():
            continue

        frame = cv2.imread(str(img_path))
        if frame is None:
            continue

        h, w = frame.shape[:2]
        t0 = time.perf_counter()
        detections = detect_objects(
            model=model,
            frame=frame,
            frame_index=0,
            timestamp_ms=0,
            confidence_threshold=0.01,
            image_width=w,
            image_height=h,
        )
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        detections = non_max_suppression(detections, iou_threshold=settings.default_iou_threshold)

        for det in detections:
            bbox = det.bbox
            px = (bbox.x - bbox.w / 2.0) * w
            py = (bbox.y - bbox.h / 2.0) * h
            pw = bbox.w * w
            ph = bbox.h * h
            results.append(
                {
                    "image_id": img_id,
                    "category_id": 1,
                    "bbox": [float(px), float(py), float(pw), float(ph)],
                    "score": float(det.confidence),
                }
            )

    median_ms = float(np.median(latencies_ms)) if latencies_ms else 0.0
    return results, round(median_ms, 2)


def evaluate_coco(
    coco_gt: Any,
    results: list[dict[str, Any]],
    image_ids: list[int],
    output_dir: Path,
) -> dict[str, Any]:
    """Compute standard COCO bbox AP/AR metrics over the evaluated image_ids."""
    from pycocotools.cocoeval import COCOeval

    if not results:
        return {"error": "No detections generated"}

    output_dir.mkdir(parents=True, exist_ok=True)
    results_file = output_dir / "coco_predictions.json"
    results_file.write_text(json.dumps(results), encoding="utf-8")

    coco_dt = coco_gt.loadRes(str(results_file))
    coco_eval = COCOeval(coco_gt, coco_dt, "bbox")
    coco_eval.params.imgIds = image_ids
    coco_eval.evaluate()
    coco_eval.accumulate()
    coco_eval.summarize()

    stats = [round(float(x), 4) for x in coco_eval.stats.tolist()]
    return {
        "mAP_50_95": stats[0],
        "mAP_50": stats[1],
        "mAP_75": stats[2],
        "mAP_small": stats[3],
        "mAP_medium": stats[4],
        "mAP_large": stats[5],
        "AR_100": stats[8],
    }


def evaluate_counting_and_crowding(
    coco_gt: Any,
    results: list[dict[str, Any]],
    image_ids: list[int],
    conf_threshold: float,
    crowded_min_gt: int = 100,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Evaluate per-frame chicken counting MAE/RMSE overall and on crowded frames."""
    gt_counts: dict[int, int] = defaultdict(int)
    for ann in coco_gt.loadAnns(coco_gt.getAnnIds(imgIds=image_ids)):
        gt_counts[int(ann["image_id"])] += 1

    pred_counts: dict[int, int] = defaultdict(int)
    for pred in results:
        if float(pred["score"]) >= conf_threshold:
            pred_counts[int(pred["image_id"])] += 1

    all_errors: list[int] = []
    crowded_errors: list[int] = []
    moderate_errors: list[int] = []

    for img_id in image_ids:
        gt = gt_counts.get(img_id, 0)
        pr = pred_counts.get(img_id, 0)
        err = pr - gt
        all_errors.append(err)
        if gt >= crowded_min_gt:
            crowded_errors.append(err)
        else:
            moderate_errors.append(err)

    def _summarize(errs: list[int]) -> dict[str, Any]:
        if not errs:
            return {"num_images": 0, "counting_MAE": None, "counting_RMSE": None}
        arr = np.array(errs, dtype=float)
        return {
            "num_images": len(errs),
            "counting_MAE": round(float(np.mean(np.abs(arr))), 4),
            "counting_RMSE": round(float(np.sqrt(np.mean(arr**2))), 4),
            "counting_bias": round(float(np.mean(arr)), 4),
        }

    overall = {
        **_summarize(all_errors),
        "mean_gt_count_per_frame": round(
            float(np.mean([gt_counts.get(i, 0) for i in image_ids])),
            2,
        ),
    }
    crowded_breakdown = {
        "crowded_threshold_chickens": crowded_min_gt,
        "crowded_subset": _summarize(crowded_errors),
        "moderate_subset": _summarize(moderate_errors),
    }
    return overall, crowded_breakdown


def main() -> None:
    """CLI entry point for vision evaluation."""
    parser = argparse.ArgumentParser(description="Evaluate chicken detection model")
    parser.add_argument(
        "--data-dir",
        type=Path,
        required=True,
        help="Evaluation data directory containing annotations.json and images/",
    )
    parser.add_argument("--model-path", type=Path, default=None, help="Path to YOLO weights")
    parser.add_argument("--output", type=Path, required=True, help="Output JSON metrics file")
    parser.add_argument("--conf-threshold", type=float, default=0.25, help="Counting threshold")
    parser.add_argument("--max-images", type=int, default=0, help="Optional cap (0 = all images)")
    args = parser.parse_args()

    ann_file: Path = args.data_dir / "annotations.json"
    img_dir: Path = args.data_dir / "images"
    if not ann_file.exists():
        msg = f"Annotations not found: {ann_file}"
        raise FileNotFoundError(msg)

    if args.model_path:
        settings.yolo_model_path = args.model_path
    registry = ModelRegistry()
    model = registry.get_yolo()
    if model is None:
        msg = "Vision model not loaded. Check --model-path or artifacts/models/."
        raise RuntimeError(msg)

    coco_gt = load_coco_gt(ann_file)
    image_ids: list[int] = sorted(coco_gt.getImgIds())
    if args.max_images > 0:
        image_ids = image_ids[: args.max_images]

    logger.info(f"Evaluating vision model '{registry.get_name('yolo')}' on {len(image_ids)} images")
    results, median_latency_ms = run_inference(model, img_dir, image_ids, coco_gt)
    coco_metrics = evaluate_coco(coco_gt, results, image_ids, args.output.parent)
    count_metrics, crowded_metrics = evaluate_counting_and_crowding(
        coco_gt,
        results,
        image_ids,
        conf_threshold=args.conf_threshold,
    )

    payload: dict[str, Any] = {
        "dataset": str(args.data_dir),
        "source_type": "PUBLIC_DATASET",
        "model_name": registry.get_name("yolo"),
        "model_version": registry.get_version("yolo"),
        "confidence_threshold": args.conf_threshold,
        "num_images": len(image_ids),
        "median_latency_ms": median_latency_ms,
        "coco_metrics": coco_metrics,
        "counting_metrics": count_metrics,
        "crowded_occluded_breakdown": crowded_metrics,
        "known_limitations": [
            (
                "Single-class barn-trained detector may emit false positives on non-farm "
                "urban/human scenes at low confidence (<0.35); deploy only on poultry house feeds."
            ),
            (
                "Heavily occluded small chickens in the far background have lower recall "
                "(mAP_small < mAP_large)."
            ),
        ],
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    logger.info(
        f"Saved vision evaluation to {args.output}: "
        f"mAP@0.5={coco_metrics.get('mAP_50')}, MAE={count_metrics.get('counting_MAE')}"
    )


if __name__ == "__main__":
    main()
