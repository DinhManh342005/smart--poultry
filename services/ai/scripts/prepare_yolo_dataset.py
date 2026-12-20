#!/usr/bin/env python3
"""Clean, merge, validate, and package multi-barn broiler datasets into YOLO format.

Inputs (all git-ignored under `data/raw/`):
  - `data/raw/roboflow/*.zip` (or extracted folders): Roboflow/YOLO datasets
  - `data/raw/hard_negatives/*`: background images (empty barns, red feeders) -> empty `.txt`
  - Optional: balanced subset from `services/ai/artifacts/eval_data/vision` (COCO Kipster Farm)

Outputs (git-ignored under `data/processed/`):
  - `data/processed/broiler_yolo_dataset/` (`images/`, `labels/`, `data.yaml`)
  - `data/processed/broiler_yolo_dataset/sanity_samples/` (visual GT checks)
  - `data/processed/broiler_yolo_dataset.zip` (ready to upload to Google Drive for Colab)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import shutil
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import cv2
import yaml

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
CHICKEN_CLASS_KEYWORDS = (
    "chicken",
    "broiler",
    "hen",
    "poultry",
    "bird",
    "chick",
    "rooster",
    "ga",
)


def _is_chicken_class(name: str, num_classes: int) -> bool:
    """Return True if a dataset class name represents a chicken/broiler."""
    cleaned = name.strip().lower()
    if num_classes == 1 and cleaned in {"0", "object", "target", *CHICKEN_CLASS_KEYWORDS}:
        return True
    return any(kw in cleaned for kw in CHICKEN_CLASS_KEYWORDS)


def _iou_xywh(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    """Compute IoU between two normalized (cx, cy, w, h) boxes."""
    ax1, ay1, ax2, ay2 = a[0] - a[2] / 2, a[1] - a[3] / 2, a[0] + a[2] / 2, a[1] + a[3] / 2
    bx1, by1, bx2, by2 = b[0] - b[2] / 2, b[1] - b[3] / 2, b[0] + b[2] / 2, b[1] + b[3] / 2
    ix1, iy1, ix2, iy2 = max(ax1, bx1), max(ay1, by1), min(ax2, bx2), min(ay2, by2)
    if ix2 <= ix1 or iy2 <= iy1:
        return 0.0
    inter = (ix2 - ix1) * (iy2 - iy1)
    area_a = max(0.0, ax2 - ax1) * max(0.0, ay2 - ay1)
    area_b = max(0.0, bx2 - bx1) * max(0.0, by2 - by1)
    union = area_a + area_b - inter
    return inter / union if union > 0 else 0.0


def _clean_boxes(
    boxes: list[tuple[float, float, float, float]],
    dedup_iou: float = 0.90,
) -> tuple[list[tuple[float, float, float, float]], int]:
    """Clamp slight edge overflows, drop tiny/invalid boxes, and deduplicate overlapping GT."""
    cleaned: list[tuple[float, float, float, float]] = []
    dropped = 0
    for cx, cy, w, h in boxes:
        if not (w > 0 and h > 0):
            dropped += 1
            continue
        x1 = max(0.0, min(1.0, cx - w / 2.0))
        y1 = max(0.0, min(1.0, cy - h / 2.0))
        x2 = max(0.0, min(1.0, cx + w / 2.0))
        y2 = max(0.0, min(1.0, cy + h / 2.0))
        nw, nh = x2 - x1, y2 - y1
        if nw < 0.004 or nh < 0.004 or (nw * nh) < 1e-5:
            dropped += 1
            continue
        cand = ((x1 + x2) / 2.0, (y1 + y2) / 2.0, nw, nh)
        if any(_iou_xywh(cand, prev) >= dedup_iou for prev in cleaned):
            dropped += 1
            continue
        cleaned.append(cand)
    return cleaned, dropped


def _load_class_map(dataset_root: Path) -> set[int]:
    """Inspect `data.yaml` and return set of class IDs that map to `chicken`."""
    yaml_candidates = list(dataset_root.rglob("data.yaml"))
    if not yaml_candidates:
        return {0}
    data = yaml.safe_load(yaml_candidates[0].read_text(encoding="utf-8")) or {}
    names = data.get("names")
    if isinstance(names, list):
        n = len(names)
        kept = {i for i, name in enumerate(names) if _is_chicken_class(str(name), n)}
        return kept or {0}
    if isinstance(names, dict):
        n = len(names)
        kept = {int(k) for k, name in names.items() if _is_chicken_class(str(name), n)}
        return kept or {0}
    return {0}


def _collect_yolo_folder(
    root: Path,
    source_tag: str,
) -> list[dict[str, Any]]:
    """Collect (image_path, cleaned_boxes, source_tag) from a YOLO-structured directory."""
    allowed_cls = _load_class_map(root)
    records: list[dict[str, Any]] = []

    for img_path in sorted(root.rglob("*")):
        if not img_path.is_file() or img_path.suffix.lower() not in IMAGE_EXTS:
            continue
        # Match label file: .../images/<split>/<stem>.jpg -> .../labels/<split>/<stem>.txt
        parts = list(img_path.parts)
        label_path: Path | None = None
        if "images" in parts:
            idx = len(parts) - 1 - parts[::-1].index("images")
            candidate_parts = [*parts[:idx], "labels", *parts[idx + 1 :]]
            candidate = Path(*candidate_parts).with_suffix(".txt")
            if candidate.exists():
                label_path = candidate
        if label_path is None:
            sibling = img_path.with_suffix(".txt")
            if sibling.exists():
                label_path = sibling

        raw_boxes: list[tuple[float, float, float, float]] = []
        if label_path is not None:
            for line in label_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                tokens = line.strip().split()
                if len(tokens) < 5:
                    continue
                try:
                    cls_id = int(float(tokens[0]))
                    if cls_id not in allowed_cls:
                        continue
                    # Support standard YOLO bbox (5 tokens) and polygon->bbox (>5 tokens)
                    if len(tokens) == 5:
                        cx, cy, w, h = (float(t) for t in tokens[1:5])
                    else:
                        coords = [float(t) for t in tokens[1:]]
                        xs, ys = coords[0::2], coords[1::2]
                        x1, x2 = min(xs), max(xs)
                        y1, y2 = min(ys), max(ys)
                        cx, cy, w, h = (x1 + x2) / 2.0, (y1 + y2) / 2.0, x2 - x1, y2 - y1
                    raw_boxes.append((cx, cy, w, h))
                except ValueError:
                    continue

        cleaned, dropped = _clean_boxes(raw_boxes)
        records.append(
            {
                "image_path": img_path,
                "boxes": cleaned,
                "dropped_boxes": dropped,
                "source": source_tag,
                "is_negative": len(cleaned) == 0,
            }
        )
    return records


def _collect_kipster_coco(coco_dir: Path, max_images: int, seed: int) -> list[dict[str, Any]]:
    """Collect a balanced subset from local Kipster Farm COCO dataset."""
    ann_file = coco_dir / "annotations.json"
    img_dir = coco_dir / "images"
    if not ann_file.exists() or max_images <= 0:
        return []

    coco = json.loads(ann_file.read_text(encoding="utf-8"))
    images_by_id = {int(img["id"]): img for img in coco.get("images", [])}
    anns_by_img: dict[int, list[dict[str, Any]]] = {}
    for ann in coco.get("annotations", []):
        anns_by_img.setdefault(int(ann["image_id"]), []).append(ann)

    rng = random.Random(seed)
    img_ids = sorted(images_by_id.keys())
    rng.shuffle(img_ids)
    selected = img_ids[:max_images]

    records: list[dict[str, Any]] = []
    for iid in selected:
        info = images_by_id[iid]
        img_path = img_dir / info["file_name"]
        if not img_path.exists():
            continue
        iw, ih = float(info["width"]), float(info["height"])
        raw_boxes: list[tuple[float, float, float, float]] = []
        for ann in anns_by_img.get(iid, []):
            x, y, bw, bh = (float(v) for v in ann["bbox"])
            raw_boxes.append(((x + bw / 2.0) / iw, (y + bh / 2.0) / ih, bw / iw, bh / ih))
        cleaned, dropped = _clean_boxes(raw_boxes)
        records.append(
            {
                "image_path": img_path,
                "boxes": cleaned,
                "dropped_boxes": dropped,
                "source": "kipster_coco",
                "is_negative": len(cleaned) == 0,
            }
        )
    return records


def _collect_hard_negatives(neg_dir: Path) -> list[dict[str, Any]]:
    """Collect hard-negative background images (empty barns, red feeders) with empty labels."""
    if not neg_dir.exists():
        return []
    records: list[dict[str, Any]] = []
    for img_path in sorted(neg_dir.rglob("*")):
        if img_path.is_file() and img_path.suffix.lower() in IMAGE_EXTS:
            records.append(
                {
                    "image_path": img_path,
                    "boxes": [],
                    "dropped_boxes": 0,
                    "source": "hard_negative",
                    "is_negative": True,
                }
            )
    return records


def _draw_sanity_sample(
    img_path: Path,
    boxes: list[tuple[float, float, float, float]],
    out_path: Path,
) -> None:
    """Render ground-truth bounding boxes on an image for visual inspection."""
    frame = cv2.imread(str(img_path))
    if frame is None:
        return
    h, w = frame.shape[:2]
    for cx, cy, bw, bh in boxes:
        x1 = int((cx - bw / 2.0) * w)
        y1 = int((cy - bh / 2.0) * h)
        x2 = int((cx + bw / 2.0) * w)
        y2 = int((cy + bh / 2.0) * h)
        cv2.rectangle(frame, (x1, y1), (x2, y2), (36, 220, 90), 2)
    cv2.putText(
        frame,
        f"GT boxes: {len(boxes)}",
        (16, 36),
        cv2.FONT_HERSHEY_SIMPLEX,
        1.0,
        (0, 255, 255),
        2,
    )
    cv2.imwrite(str(out_path), frame)


def main() -> None:
    """CLI entry point."""
    parser = argparse.ArgumentParser(
        description="Clean and merge multi-barn broiler datasets into YOLO11 training format"
    )
    parser.add_argument(
        "--roboflow-dir",
        type=Path,
        default=Path("../../data/raw/roboflow"),
        help="Folder containing Roboflow YOLO .zip files or extracted folders",
    )
    parser.add_argument(
        "--hard-negatives-dir",
        type=Path,
        default=Path("../../data/raw/hard_negatives"),
        help="Folder containing background/feeder images (empty labels)",
    )
    parser.add_argument(
        "--kipster-coco-dir",
        type=Path,
        default=Path("artifacts/eval_data/vision"),
        help="Local Kipster Farm COCO dataset directory",
    )
    parser.add_argument(
        "--include-kipster",
        type=int,
        default=150,
        help="Max images sampled from Kipster Farm COCO (0 to disable)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("../../data/processed/broiler_yolo_dataset"),
        help="Output YOLO dataset folder",
    )
    parser.add_argument("--val-ratio", type=float, default=0.15, help="Validation split ratio")
    parser.add_argument("--seed", type=int, default=42, help="Random seed")
    args = parser.parse_args()

    all_records: list[dict[str, Any]] = []
    temp_dirs: list[tempfile.TemporaryDirectory[str]] = []

    try:
        if args.roboflow_dir.exists():
            for item in sorted(args.roboflow_dir.iterdir()):
                if item.is_file() and item.suffix.lower() == ".zip":
                    tmp = tempfile.TemporaryDirectory(prefix="rf_extract_")
                    temp_dirs.append(tmp)
                    with zipfile.ZipFile(item, "r") as zf:
                        zf.extractall(tmp.name)
                    all_records.extend(_collect_yolo_folder(Path(tmp.name), f"rf_{item.stem}"))
                elif item.is_dir():
                    all_records.extend(_collect_yolo_folder(item, f"rf_{item.name}"))

        all_records.extend(
            _collect_kipster_coco(args.kipster_coco_dir, args.include_kipster, args.seed)
        )
        all_records.extend(_collect_hard_negatives(args.hard_negatives_dir))

        if not all_records:
            raise SystemExit(
                f"No images found! Put Roboflow YOLO .zip files in {args.roboflow_dir} "
                f"or background images in {args.hard_negatives_dir}."
            )

        # Deduplicate exact image files by SHA-256 and drop unreadable/tiny images
        valid_records: list[dict[str, Any]] = []
        seen_hashes: set[str] = set()
        corrupt_count = 0
        dup_images = 0

        for rec in all_records:
            img_path: Path = rec["image_path"]
            digest = hashlib.sha256(img_path.read_bytes()).hexdigest()
            if digest in seen_hashes:
                dup_images += 1
                continue
            frame = cv2.imread(str(img_path))
            if frame is None or frame.shape[0] < 32 or frame.shape[1] < 32:
                corrupt_count += 1
                continue
            seen_hashes.add(digest)
            rec["sha256_short"] = digest[:10]
            valid_records.append(rec)

        # Stratified split per source so train/val have the same domain mix
        rng = random.Random(args.seed)
        by_source: dict[str, list[dict[str, Any]]] = {}
        for rec in valid_records:
            by_source.setdefault(str(rec["source"]), []).append(rec)

        train_recs: list[dict[str, Any]] = []
        val_recs: list[dict[str, Any]] = []
        for src_recs in by_source.values():
            rng.shuffle(src_recs)
            n_val = max(1, int(round(len(src_recs) * args.val_ratio))) if len(src_recs) >= 5 else 0
            val_recs.extend(src_recs[:n_val])
            train_recs.extend(src_recs[n_val:])

        out_dir: Path = args.output_dir
        if out_dir.exists():
            shutil.rmtree(out_dir)
        for split in ("train", "val"):
            (out_dir / "images" / split).mkdir(parents=True, exist_ok=True)
            (out_dir / "labels" / split).mkdir(parents=True, exist_ok=True)
        sanity_dir = out_dir / "sanity_samples"
        sanity_dir.mkdir(parents=True, exist_ok=True)

        total_boxes = 0
        dropped_boxes = 0
        for split, split_recs in (("train", train_recs), ("val", val_recs)):
            for idx, rec in enumerate(split_recs):
                src_img: Path = rec["image_path"]
                stem = f"{rec['source']}_{idx:05d}_{rec['sha256_short']}"
                dst_img = out_dir / "images" / split / f"{stem}{src_img.suffix.lower()}"
                dst_lbl = out_dir / "labels" / split / f"{stem}.txt"
                shutil.copy2(src_img, dst_img)
                lines = [
                    f"0 {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}" for cx, cy, bw, bh in rec["boxes"]
                ]
                dst_lbl.write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8")
                total_boxes += len(rec["boxes"])
                dropped_boxes += int(rec["dropped_boxes"])

        # Save up to 8 sanity-check images (2 per source)
        sample_idx = 0
        for src, src_recs in by_source.items():
            for rec in src_recs[:2]:
                if sample_idx >= 8:
                    break
                _draw_sanity_sample(
                    rec["image_path"],
                    rec["boxes"],
                    sanity_dir / f"sample_{sample_idx:02d}_{src}.jpg",
                )
                sample_idx += 1

        data_yaml = {
            "path": ".",
            "train": "images/train",
            "val": "images/val",
            "nc": 1,
            "names": {0: "chicken"},
        }
        (out_dir / "data.yaml").write_text(yaml.safe_dump(data_yaml, sort_keys=False), "utf-8")

        stats = {
            "total_images": len(valid_records),
            "train_images": len(train_recs),
            "val_images": len(val_recs),
            "total_boxes": total_boxes,
            "dropped_invalid_or_dup_boxes": dropped_boxes,
            "corrupt_images_skipped": corrupt_count,
            "duplicate_images_skipped": dup_images,
            "sources": {k: len(v) for k, v in by_source.items()},
        }
        (out_dir / "dataset_stats.json").write_text(json.dumps(stats, indent=2), encoding="utf-8")

        zip_path = out_dir.parent / f"{out_dir.name}.zip"
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for file_path in sorted(out_dir.rglob("*")):
                if file_path.is_file() and "sanity_samples" not in file_path.parts:
                    zf.write(file_path, file_path.relative_to(out_dir))

        print(json.dumps(stats, indent=2))
        print(f"\nReady for Google Colab: {zip_path.resolve()}")
        print(f"Sanity samples saved in: {sanity_dir.resolve()}")
    finally:
        for tmp in temp_dirs:
            tmp.cleanup()


if __name__ == "__main__":
    main()
