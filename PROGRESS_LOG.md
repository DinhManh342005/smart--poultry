# Smart Poultry AI Service - Progress Log

## Project Overview
AI Service for Smart Poultry: Computer Vision (YOLO), Time-series Anomaly/Forecast, Risk Evaluation.

---

## ✅ Completed (2026-12-06)

| Task | Description | Files Changed |
|------|-------------|---------------|
| **Disk cleanup** | Cleared ~3.5GB cache (uv 3.1GB, JetBrains, vscode, etc.) | - |
| **Fix middleware bug** | `app/main.py:59` - `setup_logging` used as context manager (wrong, returns Logger). Fixed to use `logger.info(..., extra={"request_id": ...})` | `services/ai/app/main.py` |
| **Fix frame sampler** | `app/pipelines/vision/frame_sampler.py` - Handle `file://` URLs by stripping prefix for `cv2.imread()` | `services/ai/app/pipelines/vision/frame_sampler.py` |
| **Remove fake eval data** | Deleted `artifacts/eval_data/vision/annotations.json` - was mock data, not matching actual images | `services/ai/artifacts/eval_data/vision/annotations.json` (deleted) |
| **Test vision endpoint** | POST `/internal/v1/vision/detect` works with YOLOv8n (COCO). Returns person/tie detections (no chicken class in COCO) | Verified via API |

---

## 📊 Current State

### Models Status
| Model | Status | Location | Notes |
|-------|--------|----------|-------|
| YOLOv8n (vision) | ✅ Loaded | `artifacts/models/yolov8n.pt` | COCO pre-trained - 80 classes, **NO chicken** |
| Anomaly | ✅ Mock loaded | Statistical baseline | Rule-based, no weights needed |
| Forecast | ✅ Mock loaded | Persistence + MA | Rule-based, no weights needed |
| Risk | ✅ Mock loaded | Rule-based v1 | Config-driven thresholds |

### API Endpoints Tested
| Endpoint | Method | Status | Notes |
|----------|--------|--------|-------|
| `/internal/v1/health` | GET | ✅ Works | Returns `status: degraded` (models not fully loaded) |
| `/internal/v1/vision/detect` | POST | ✅ Works | Detects COCO classes (person, tie, bus...) |
| `/internal/v1/timeseries/anomaly` | POST | ✅ Works | Statistical baseline - needs 10+ points, returns anomaly flags |
| `/internal/v1/timeseries/forecast` | POST | ✅ Works | Moving average model - returns forecast points with uncertainty |
| `/internal/v1/risk/evaluate` | POST | ✅ Works | Rule-based - evaluates sensor thresholds, returns recommendations |

### Data Status
| Dataset | Location | Status |
|---------|----------|--------|
| Vision eval images | `artifacts/eval_data/vision/images/` | 3 images (sample_chicken_1-3.jpg) - **NOT chicken**, actually person/bus scenes |
| Vision annotations | `artifacts/eval_data/vision/annotations.json` | **DELETED** - was fake/mock |
| Timeseries eval | `artifacts/eval_data/timeseries/` | CSV/JSON files exist |

---

## 🎯 Next Steps (Priority Order)

### High Priority
1. ~~**Test anomaly endpoint**~~ ✅ DONE - Works with statistical baseline
2. ~~**Test forecast endpoint**~~ ✅ DONE - Moving average model works
3. ~~**Test risk endpoint**~~ ✅ DONE - Rule-based evaluation works

### Medium Priority
4. **Decide on chicken detection approach:**
   - Option A: Use COCO model as-is (detect person = farmer presence proxy)
   - Option B: Train custom YOLO on chicken dataset (need 200-500 labeled images)
   - Option C: Use pre-trained poultry model if available (YOLOv8-poultry, etc.)

### Low Priority
5. **Integration test with backend** - Start `services/backend` and test end-to-end
6. **Add proper eval dataset** - Real chicken images + correct annotations (YOLO format)
7. **Fix anomaly endpoint** - Currently returns `INSUFFICIENT_DATA` even with 10 points (boundary condition)

---

## 📝 Test Results Summary (2026-12-06)

| Endpoint | Request | Response | Notes |
|----------|---------|----------|-------|
| **Vision detect** | Image with person/tie | 3 detections (person×2, tie) | COCO model, no chicken class |
| **Anomaly** | 10 temp points (last=45°C spike) | ✅ Works - anomaly_score=0.63, flags spike | Fixed 3 bugs (see below) |
| **Forecast** | 30 history points, 30min horizon | 30 forecast points @ 25.96°C | Moving average + uncertainty |
| **Risk** | Temp 35°C, Humidity 80%, NH3 25ppm | Level: NORMAL, Rec: INCREASE_VENTILATION | Rule-based thresholds |

---

## 🐛 Bugs Fixed During Testing (2026-12-06)

| File | Bug | Fix |
|------|-----|-----|
| `app/services/timeseries_service.py:39` | Ternary operator precedence: `len(series) < request.min_history_points if hasattr(...) else 10` evaluated as `(len < attr) if hasattr else 10` → always truthy | Added explicit `min_points` variable |
| `app/pipelines/anomaly/rule_baseline.py:160-164` | `datetime.utcnow()` (naive) - `measured_at` (aware) subtraction error | Use `datetime.now(timezone.utc)` when input has tzinfo |
| `app/pipelines/anomaly/rule_baseline.py:174,187` | `expected_range=[]` violates Pydantic `min_length=2` | Changed to `[value, value]` |

---

## 📝 Deviations / Discoveries

| Date | Discovery | Impact | Decision |
|------|-----------|--------|----------|
| 2026-12-06 | `annotations.json` was fake - bboxes don't match images at all | Cannot use for evaluation | Deleted file |
| 2026-12-06 | 3 eval images are NOT chicken (person, bus stop) | Cannot test chicken detection | Need real chicken images |
| 2026-12-06 | `sample_chicken_1.jpg` == `sample_chicken_3.jpg` (identical MD5) | Duplicate test case | Noted, keep for now |

---

## 🔧 Commands Reference

```bash
# Start AI service
cd services/ai
YOLO_MODEL_PATH=artifacts/models/yolov8n.pt uv run uvicorn app.main:app --port 8001

# Test vision detect
curl -X POST http://localhost:8001/internal/v1/vision/detect \
  -H "Content-Type: application/json" \
  -d '{"job_id": "test-1", "media_url": "file:///path/to/image.jpg", "confidence_threshold": 0.25}'

# Test health
curl http://localhost:8001/internal/v1/health

# Run tests
make ai-test

# Lint/format
make ai-lint
make ai-format
```

---

## 📌 Key Files to Know

| File | Purpose |
|------|---------|
| `app/main.py` | FastAPI app, middleware, lifespan |
| `app/api/vision.py` | Vision detect endpoint |
| `app/services/vision_service.py` | Pipeline orchestration |
| `app/pipelines/vision/detector.py` | YOLO inference |
| `app/pipelines/vision/frame_sampler.py` | Load image/video frames |
| `app/services/model_registry.py` | Lazy model loading |
| `app/schemas/vision.py` | Request/Response Pydantic models |
| `app/core/config.py` | Settings (model paths, device, etc.) |

---

*Last updated: 2026-12-06*
*Next update: After testing anomaly/forecast/risk endpoints*