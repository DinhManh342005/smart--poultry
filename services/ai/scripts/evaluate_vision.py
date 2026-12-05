#!/usr/bin/env python
"""Vision model evaluation script - precision, recall, mAP, counting MAE."""

import argparse
import json
from pathlib import Path
from typing import List, Dict, Tuple
import numpy as np
from collections import defaultdict

try:
    from pycocotools.coco import COCO
    from pycocotools.cocoeval import COCOeval
    COCO_AVAILABLE = True
except ImportError:
    COCO_AVAILABLE = False

from app.pipelines.vision.detector import detect_objects, non_max_suppression
from app.services.model_registry import ModelRegistry
from app.core.config import settings
from app.core.logging import setup_logging

logger = setup_logging()


def load_coco_gt(annotation_file: Path) -> "COCO":
    """Load COCO ground truth annotations."""
    if not COCO_AVAILABLE:
        raise RuntimeError("pycocotools not installed. Install with: uv add pycocotools")
    return COCO(str(annotation_file))


def run_inference(model, image_dir: Path, image_ids: List[int], coco_gt: "COCO") -> List[Dict]:
    """Run detection on images and return COCO format results."""
    import cv2

    results = []
    for img_id in image_ids:
        img_info = coco_gt.loadImgs(img_id)[0]
        img_path = image_dir / img_info["file_name"]

        if not img_path.exists():
            logger.warning(f"Image not found: {img_path}")
            continue

        frame = cv2.imread(str(img_path))
        if frame is None:
            logger.warning(f"Failed to load: {img_path}")
            continue

        h, w = frame.shape[:2]
        detections = detect_objects(
            model=model,
            frame=frame,
            frame_index=0,
            timestamp_ms=0,
            confidence_threshold=0.001,  # Low threshold for evaluation
            image_width=w,
            image_height=h,
        )

        # Apply NMS
        detections = non_max_suppression(detections, iou_threshold=0.45)

        for det in detections:
            # Convert normalized bbox to COCO format [x, y, width, height] in pixels
            bbox = det.bbox
            x = (bbox.x - bbox.w / 2) * w
            y = (bbox.y - bbox.h / 2) * h
            width = bbox.w * w
            height = bbox.h * h

            results.append({
                "image_id": img_id,
                "category_id": det.class_id + 1,  # COCO categories are 1-indexed
                "bbox": [float(x), float(y), float(width), float(height)],
                "score": float(det.confidence),
            })

    return results


def evaluate_coco(coco_gt: "COCO", results: List[Dict], output_dir: Path) -> Dict:
    """Run COCO evaluation and return metrics."""
    if not results:
        return {"error": "No detections generated"}

    # Save results
    results_file = output_dir / "coco_results.json"
    with open(results_file, "w") as f:
        json.dump(results, f)

    # Load results into COCO eval
    coco_dt = coco_gt.loadRes(str(results_file))
    coco_eval = COCOeval(coco_gt, coco_dt, "bbox")
    coco_eval.evaluate()
    coco_eval.accumulate()
    coco_eval.summarize()

    # Extract metrics
    # stats: [AP@[IoU=0.50:0.95], AP@0.5, AP@0.75, AP@[IoU=0.50:0.95] small, medium, large, AR@1, AR@10, AR@100, AR@small, medium, large]
    stats = coco_eval.stats.tolist()

    return {
        "mAP_50_95": stats[0],
        "mAP_50": stats[1],
        "mAP_75": stats[2],
        "mAP_small": stats[3],
        "mAP_medium": stats[4],
        "mAP_large": stats[5],
        "AR_1": stats[6],
        "AR_10": stats[7],
        "AR_100": stats[8],
        "AR_small": stats[9],
        "AR_medium": stats[10],
        "AR_large": stats[11],
        "per_class": _per_class_metrics(coco_eval, coco_gt),
    }


def _per_class_metrics(coco_eval: "COCOeval", coco_gt: "COCO") -> Dict:
    """Extract per-class AP."""
    metrics = {}
    cat_ids = coco_gt.getCatIds()
    for cat_id in cat_ids:
        cat_info = coco_gt.loadCats(cat_id)[0]
        cat_name = cat_info["name"]

        # Get precision for this class at IoU=0.5
        precisions = coco_eval.eval["precision"]  # [IoU, recall, cls, area, maxDet]
        if len(precisions.shape) == 5:
            # precision[iou, recall, cls, area, maxDet]
            class_prec = precisions[0, :, cat_ids.index(cat_id), 0, 2]  # IoU=0.5, all area, maxDet=100
            valid = class_prec[class_prec > -1]
            ap = float(np.mean(valid)) if len(valid) > 0 else 0.0
            metrics[cat_name] = {"AP_50": ap}
    return metrics


def evaluate_counting(coco_gt: "COCO", results: List[Dict], image_ids: List[int]) -> Dict:
    """Evaluate counting accuracy (MAE, RMSE) per image."""
    # Count GT per image
    gt_counts = defaultdict(int)
    for ann in coco_gt.loadAnns(coco_gt.getAnnIds(imgIds=image_ids)):
        gt_counts[ann["image_id"]] += 1

    # Count predictions per image
    pred_counts = defaultdict(int)
    for r in results:
        pred_counts[r["image_id"]] += 1

    # Compute MAE, RMSE
    errors = []
    for img_id in image_ids:
        gt = gt_counts.get(img_id, 0)
        pred = pred_counts.get(img_id, 0)
        errors.append(pred - gt)

    errors = np.array(errors)
    mae = float(np.mean(np.abs(errors)))
    rmse = float(np.sqrt(np.mean(errors**2)))
    bias = float(np.mean(errors))

    return {
        "counting_MAE": mae,
        "counting_RMSE": rmse,
        "counting_bias": bias,
        "per_image": {str(k): {"gt": gt_counts.get(k, 0), "pred": pred_counts.get(k, 0), "error": pred_counts.get(k, 0) - gt_counts.get(k, 0)} for k in image_ids},
    }


def evaluate_crowded_occluded(coco_gt: "COCO", results: List[Dict], image_ids: List[int]) -> Dict:
    """Evaluate on crowded/occluded images separately (if annotated)."""
    # This would require additional annotations marking crowded images
    # Placeholder for future enhancement
    return {"note": "Requires crowded/occluded subset annotations"}


def main():
    parser = argparse.ArgumentParser(description="Evaluate vision detection model")
    parser.add_argument("--data-dir", type=Path, required=True, help="Evaluation data directory (COCO format)")
    parser.add_argument("--model-path", type=Path, help="Path to model weights")
    parser.add_argument("--output", type=Path, required=True, help="Output JSON file for metrics")
    parser.add_argument("--conf-threshold", type=float, default=0.25, help="Confidence threshold")
    parser.add_argument("--iou-threshold", type=float, default=0.45, help="IoU threshold for NMS")
    args = parser.parse_args()

    data_dir = args.data_dir
    ann_file = data_dir / "annotations.json"
    img_dir = data_dir / "images"

    if not ann_file.exists():
        raise FileNotFoundError(f"Annotations not found: {ann_file}")

    # Load model
    registry = ModelRegistry()
    if args.model_path:
        settings.yolo_model_path = args.model_path
    model = registry.get_yolo()

    if model is None:
        raise RuntimeError("Model not loaded. Check YOLO_MODEL_PATH.")

    # Load ground truth
    coco_gt = load_coco_gt(ann_file)
    image_ids = coco_gt.getImgIds()

    logger.info(f"Evaluating on {len(image_ids)} images")

    # Run inference
    results = run_inference(model, img_dir, image_ids, coco_gt)
    logger.info(f"Generated {len(results)} detections")

    # COCO evaluation
    logger.info("Running COCO evaluation...")
    coco_metrics = evaluate_coco(coco_gt, results, args.output.parent)

    # Counting evaluation
    logger.info("Evaluating counting accuracy...")
    count_metrics = evaluate_counting(coco_gt, results, image_ids)

    # Crowded/occluded (placeholder)
    crowded_metrics = evaluate_crowded_occluded(coco_gt, results, image_ids)

    # Combine
    all_metrics = {
        "dataset": str(data_dir),
        "model_path": str(settings.yolo_model_path) if settings.yolo_model_path else "default",
        "confidence_threshold": args.conf_threshold,
        "iou_threshold": args.iou_threshold,
        "num_images": len(image_ids),
        "num_detections": len(results),
        "coco_metrics": coco_metrics,
        "counting_metrics": count_metrics,
        "crowded_occluded": crowded_metrics,
    }

    # Save
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with open(args.output, "w") as f:
        json.dump(all_metrics, f, indent=2)

    logger.info(f"Results saved to {args.output}")
    logger.info(f"mAP@0.5: {coco_metrics.get('mAP_50', 0):.4f}")
    logger.info(f"mAP@0.5:0.95: {coco_metrics.get('mAP_50_95', 0):.4f}")
    logger.info(f"Counting MAE: {count_metrics.get('counting_MAE', 0):.4f}")


if __name__ == "__main__":
    main()