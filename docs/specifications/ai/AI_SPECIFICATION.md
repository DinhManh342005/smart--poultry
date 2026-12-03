# DOC-04 — AI Service Specification

## 1. Mục tiêu 🎯

AI Service xử lý các tác vụ suy luận và phân tích dữ liệu. Service không sở hữu nghiệp vụ quản lý trang trại, không truy cập trực tiếp MySQL của Backend và không điều khiển actuator.

## 2. Thành phần 🧩

**PROPOSED structure**
```text
ai-service/
├── app/
│   ├── api/
│   ├── schemas/
│   ├── services/
│   ├── pipelines/
│   │   ├── vision/
│   │   ├── anomaly/
│   │   ├── forecasting/
│   │   └── risk/
│   ├── models/
│   ├── evaluation/
│   └── core/
├── tests/
├── scripts/
├── artifacts/
└── requirements.txt
```

## 3. AI task catalogue 📋

| Task ID | Bài toán | Input | Output | Mức |
|---|---|---|---|---|
| AI-CV-01 | Chicken detection | Image/frame | Boxes, confidence, count/frame | MVP |
| AI-CV-02 | Region distribution | Detection + region config | Count/ratio per region | MVP |
| AI-TS-01 | Sensor anomaly | Time-series readings | Anomaly score/flags/evidence | MVP |
| AI-TS-02 | Temperature forecast | Historical readings | Forecast horizon + uncertainty nếu hỗ trợ | MVP |
| AI-TS-03 | Humidity forecast | Historical readings | Forecast horizon + uncertainty nếu hỗ trợ | MVP |
| AI-RISK-01 | Risk aggregation | Sensor/forecast/AI signals | Level + evidence | MVP |
| AI-REC-01 | Recommendation | Risk + rules/context | Suggested action + rationale | MVP |
| AI-CV-03 | Tracking | Video frames | Track IDs and trajectories | Extension |
| AI-CV-04 | Behavior/activity analysis | Video | Activity labels | Extension; dataset dependent |
| AI-TS-04 | Feed/water trend anomaly | Daily records | Trend/anomaly | Extension |

## 4. Computer vision pipeline 👁️

1. Validate media type, dimensions and duration.
2. Decode video and sample frames using configured sampling policy.
3. Resize/normalize frames according to model requirements.
4. Run object detector.
5. Apply post-processing (confidence threshold, NMS if model requires).
6. Map boxes to configured image regions.
7. Aggregate per-frame statistics.
8. Store result with source/model/version/parameters.
9. Return annotated output or references to generated artifacts.

Required detection fields:
- `classId`, `className`
- `confidence`
- `bbox` in documented coordinate convention
- `frameIndex`
- `timestampMs`
- `imageWidth`, `imageHeight`

Count semantics:
- `countPerFrame`: number of detections in one frame.
- `sampledFrameStats`: counts for selected frames.
- `uniqueIndividualsEstimate`: must not be returned unless a tracking/re-identification method has been implemented and evaluated for that claim.

Region configuration must define coordinate system and overlap behavior. A detection overlapping multiple regions needs a deterministic policy (center point, maximum intersection, or multi-membership); select and document before implementation.

## 5. Model and dataset governance 📊

For every dataset/model record:
- Name and source URL/DOI.
- License and permitted use.
- Download date/version.
- Annotation format and classes.
- Train/validation/test split.
- Preprocessing steps.
- Known bias/limitations.
- Model architecture and weights version.
- Evaluation environment and metrics.

Do not mix frames from the same source video across train and test if this causes leakage. Prefer split by video/source session where possible.

Public dataset media are not automatically evidence of the demo flock. Preserve source metadata and label `PUBLIC_DATASET`.

## 6. Anomaly detection ⚠️

Input: timestamped, validated telemetry series and sensor metadata.
Candidate methods: rule/statistical baseline first; Isolation Forest or other ML method only if dataset and evaluation justify it.

Output:
- metric and observed value.
- anomaly score/flag.
- evaluated time window.
- evidence/features.
- model or rule version.
- confidence/limitations if available.

Missing/stale/invalid sensor data is a data-quality/connectivity condition; do not silently treat it as a normal numeric reading.

## 7. Forecasting 🔮

Initial target horizon: 5–15 minutes, as stated in [Project Baseline](../../01_PROJECT_BASELINE.md). The exact horizon, sampling interval and minimum history are `TBD`.
- Build persistence/last-value and moving-average baselines.
- Compare model forecasts against baselines.
- Avoid random train/test split for time series.
- Use chronological split and rolling evaluation when feasible.
- Report MAE and RMSE; report per horizon and per sensor/house where sample size permits.
- Record forecast creation time, target time, horizon, input window and model version.

Do not claim forecast accuracy before evaluation.

## 8. Risk and recommendation ⚖️

Risk aggregation should be explainable and traceable. It may combine:
- Current valid sensor values.
- Recent trends.
- Forecasts.
- Sensor quality/connectivity.
- Region distribution observations.
- Flock age/stage and management records where appropriate.

Risk levels in baseline: NORMAL, ATTENTION, PRIORITY_CHECK (display labels may be Vietnamese).
Each result must include evidence and source timestamps.

Recommendation output should contain:
- `actionCode`
- `targetType` / `targetId`
- `reason`
- `evidence[]`
- `validUntil`
- `requiresHumanApproval`
- `safetyConstraints[]`

Recommendations are not prescriptions. No diagnosis, medicine selection or dosage generation.

## 9. AI API behavior 🔌

- Validate request schema.
- Return explicit model/version.
- Use request/job ID for traceability.
- Bound image/video size and processing duration.
- Provide deterministic preprocessing configuration where possible.
- Return typed errors.
- Do not return arbitrary natural-language-only payload where structured data is required.

## 10. Hardware and performance constraints ⚡

Development hardware includes an NVIDIA RTX 3050 with 4 GB VRAM. Therefore:
- Start with compact pretrained detection models.
- Use reduced image resolution and batch size.
- Sample video frames rather than processing every frame by default.
- Provide CPU fallback for smoke tests.
- Avoid loading multiple large models concurrently.
- Measure VRAM, RAM and inference time.
- Training is optional until a suitable labeled dataset and baseline are ready; first validate inference and data pipeline.

## 11. AI evaluation and release gate 📈

Vision:
- Precision, Recall, mAP at stated IoU threshold.
- Counting MAE where ground-truth count exists.
- Evaluate crowded/occluded examples separately.

Anomaly:
- Precision, Recall, F1.
- False alerts per time window.
- Detection delay if labels allow.

Forecasting:
- MAE, RMSE.
- Baseline comparison.
- Error by forecast horizon.

No model is accepted solely because a few demo images look correct. Store evaluation script, split definition, metrics and known failure cases.

## Chi tiết bổ sung — Pipeline, model interface, dataset và tiêu chí đánh giá

### Cấu trúc thành phần

```
ai-service/
├── app/
│   ├── api/           (FastAPI routes, request validation)
│   ├── schemas/       (Pydantic request/response)
│   ├── services/      (inference job orchestration)
│   ├── pipelines/
│   │   ├── vision/    (frame extraction, detection, region aggregation)
│   │   ├── anomaly/   (rule/statistical, ML)
│   │   ├── forecasting/ (persistence baseline, MA, model forecast)
│   │   └── risk/      (evidence aggregation, level, recommendation)
│   ├── models/        (model registry metadata, artifact reference)
│   ├── evaluation/    (metrics scripts, split definitions)
│   └── core/          (config, logging, tracing)
├── tests/
├── scripts/
├── artifacts/         (không commit vào Git)
└── requirements.txt
```

### Catalog tác vụ AI

| Task ID | Bài toán | Input | Output | Mức |
|---|---|---|---|---|
| AI-CV-01 | Chicken detection | Image/frame | Boxes, confidence, count/frame | MVP |
| AI-CV-02 | Region distribution | Detection + region config | Count/ratio per region | MVP |
| AI-TS-01 | Sensor anomaly | Time-series readings | Anomaly score/flags/evidence | MVP |
| AI-TS-02 | Temperature forecast | Historical readings | Forecast horizon + uncertainty | MVP |
| AI-TS-03 | Humidity forecast | Historical readings | Forecast horizon + uncertainty | MVP |
| AI-RISK-01 | Risk aggregation | Sensor/forecast/AI signals | Level + evidence | MVP |
| AI-REC-01 | Recommendation | Risk + rules/context | Suggested action + rationale | MVP |
| AI-CV-03 | Tracking | Video frames | Track IDs/trajectories | Extension |
| AI-CV-04 | Behavior/activity | Video | Activity labels | Extension (dataset dependent) |
| AI-TS-04 | Feed/water trend anomaly | Daily records | Trend/anomaly | Extension |

### Computer vision pipeline

1. Validate media type, dimensions, duration; giới hạn kích thước và thời gian xử lý.
2. Decode video và sample frames theo sampling policy đã cấu hình (không xử lý mọi frame mặc định).
3. Resize/normalize frame theo yêu cầu model.
4. Chạy object detector.
5. Post-processing: confidence threshold, NMS nếu model yêu cầu.
6. Map boxes sang vùng ảnh đã cấu hình.
7. Aggregate thống kê per-frame.
8. Lưu kết quả với source/model/version/parameters.
9. Trả annotated output hoặc reference đến artifact đã sinh.

**Trường bắt buộc của detection:**
- `classId`, `className`
- `confidence`
- `bbox` (theo coordinate convention đã documenting)
- `frameIndex`, `timestampMs`
- `imageWidth`, `imageHeight`

**Semantics count:**
- `countPerFrame`: số detection trong một frame.
- `sampledFrameStats`: counts của các frame được chọn.
- `uniqueIndividualsEstimate`: KHÔNG trả trừ khi có tracking/re-identification được triển khai và đánh giá cho claim đó.

**Vùng ảnh (region):** phải định nghĩa hệ toạ độ và hành vi chồng lấn. Detection chồng lấn nhiều vùng cần deterministic policy (center point, maximum intersection, hoặc multi-membership); chọn và ghi trước khi triển khai (DEC-013).

### Giao diện model (schema contract)

Mọi kết quả AI phải trả về kèm:
- `requestId` / `jobId` (traceability)
- `taskType`
- `modelName`, `modelVersion`
- `generatedAt`
- `resultSchemaVersion`
- structured `result`
- structured `warnings` / `limitations`

Không trả payload chỉ là tự nhiên language khi yêu cầu structured data.

**Forecast output:** `targetTime`, `horizonSeconds`, `value`, `uncertainty?`, `inputWindowStart/End`.
**Anomaly output:** `metric`, `observedValue`, `anomalyScore/flag`, `evaluatedWindow`, `evidence/features`, `modelOrRuleVersion`.
**Risk output:** `level` (NORMAL/ATTENTION/PRIORITY_CHECK), `evidence[]`, `sourceTimestamps[]`.
**Recommendation output:** `actionCode`, `targetType`, `targetId`, `reason`, `evidence[]`, `validUntil`, `requiresHumanApproval`, `safetyConstraints[]`.

### Quy cách dataset (data governance)

Mọi bản ghi dataset/model phải ghi:
- Tên và source URL/DOI.
- License và permitted use.
- Ngày download/phiên bản.
- Annotation format và classes.
- Train/validation/test split (tránh leakage: split by video/source session, không trộn frame cùng source giữa train và test).
- Các bước preprocessing.
- Known bias/limitations.
- Model architecture và weights version.
- Môi trường đánh giá và metrics.

Media công khai không tự động là bằng chứng của đàn demo; phải giữ metadata nguồn và gán nhãn `PUBLIC_DATASET`. Phân biệt rõ `SIMULATED`, `REAL_OBSERVATION`, `AI_INFERENCE`, `PUBLIC_DATASET` (BR-DATA-002).

Missing/stale/invalid sensor data là điều kiện data-quality/connectivity; KHÔNG coi lặng như đọc số bình thường.

### Pipeline anomaly detection

Input: timestamped, validated telemetry series + sensor metadata.
Phương thức ứng cử: rule/statistical baseline trước; Isolation Forest hoặc ML khác chỉ nếu dataset và đánh giá lý tính.
Output: metric, observed value, anomaly score/flag, evaluated time window, evidence/features, model/rule version, confidence/limitations.

### Pipeline forecasting

Horizon mục tiêu ban đầu: 5–15 phút (DOC-01 baseline); chính xác horizon/sampling interval/minimum history TBD (DEC-014).
- Xây dựng persistence/last-value và moving-average baselines.
- So sánh forecast model với baselines.
- Tránh random train/test split cho time series; dùng chronological split và rolling evaluation.
- Báo MAE và RMSE theo horizon và theo sensor/house khi sample size cho phép.
- Ghi forecast creation time, target time, horizon, input window, model version.
Không 주장 độ chính xác forecast trước khi đánh giá.

### Pipeline risk và recommendation

Risk aggregation explainable và traceable, kết hợp:
- Giá trị cảm biến hợp lệ hiện tại.
- Xu hướng gần đây.
- Forecasts.
- Chất lượng/kết nối cảm biến.
- Quan sát phân bố vùng.
- Tuổi đàn/giai đoạn và bản ghi quản lý (khi phù hợp).

Mỗi kết quả phải kèm `evidence` và `source timestamps`.
Recommendation KHÔNG là đơn thuốc: không chẩn đoán bệnh, không chọn thuốc, không chỉ định liều dùng.

### Hạn chế phần cứng và hiệu năng

Phát triển dùng NVIDIA RTX 3050 4 GB VRAM:
- Bắt đầu với compact pretrained detection models.
- Dùng độ phân tích ảnh giảm và batch size nhỏ.
- Sample frame video thay vì xử lý mọi frame mặc định.
- Có CPU fallback cho smoke test.
- Tránh load nhiều model lớn cùng lúc.
- Đo VRAM, RAM, inference time.
- Training là tùy chọn cho đến khi có dataset gán nhãn phù hợp và baseline; trước tiên validate inference và data pipeline.

### Tiêu chí đánh giá và release gate

**Vision:** Precision, Recall, mAP tại IoU đã ghi rõ; Counting MAE khi có ground truth count; đánh giá riêng crowded/occluded.
**Anomaly:** Precision, Recall, F1; false alerts per time window; detection delay nếu labels cho phép.
**Forecasting:** MAE, RMSE; so sánh baseline; lỗi theo forecast horizon.

Quy tắc release: không chấp nhận model chỉ vì một vài ảnh demo nhìn đúng. Phải lưu evaluation script, split definition, metrics và known failure cases. Không invention target score trước khi đánh giá; báo dataset size, split strategy, hardware, model version và limitations.

## Quy ước lập trình — Python / FastAPI 🐍🚀

**Trạng thái:** `PROPOSED` — cần Tech Lead duyệt trước khi dùng làm điều kiện review bắt buộc. Không thay thế [DOC-00](../../00_PROJECT_GUIDE.md) hay [DOC-10](../../operations/LOCAL_DEVELOPMENT.md).

### 1. Runtime, dependency và môi trường 📦

- Python 3.12 (Docker image dùng `python3.12`); `requires-python` trong `pyproject.toml` phải bao phủ version này.
- Quản lý dependency bằng **uv**: `pyproject.toml` + `uv.lock`. `uv.lock` **phải commit**; không dùng `pip install` trực tiếp, không tạo `requirements.txt` song song.
- Dependency mới: thêm bằng `uv add <pkg>` (dev: `uv add --group dev <pkg>`), kèm lý do và license. Ưu tiên thư viện đã có trong lock.
- Pin phiên bản tối thiểu (`>=x.y`) trong `pyproject.toml`; lock giữ phiên bản chính xác.
- Không import thư viện nặng (torch, ultralytics, opencv) ở module top-level của API nếu chỉ dùng trong pipeline; lazy import để health check vẫn chạy khi thiếu model.

### 2. Đặt tên 🏷️

| Thành phần | Quy ước | Ví dụ |
|---|---|---|
| Package / module | `snake_case`, danh từ số ít | `app/pipelines/forecasting/baseline.py` |
| Class | PascalCase | `ForecastService`, `TelemetryReading` |
| Hàm / biến | snake_case | `predict_next_window()`, `input_window` |
| Hằng số | UPPER_SNAKE | `DEFAULT_HORIZON_SECONDS` |
| Private | tiền tố `_` | `_normalize_frames()` |
| Pydantic model request | hậu tố `Request` | `AnalyzeImageRequest` |
| Pydantic model response | hậu tố `Response` | `ForecastResponse` |
| Abstract base / Protocol | hậu tố `Protocol` hoặc `Base` | `DetectorProtocol` |
| Exception | hậu tố `Error` | `ModelNotLoadedError` |
| Test file | `test_<module>.py` | `test_forecasting.py` |
| Test function | `test_<hành_vi>_<điều_kiện>` | `test_forecast_rejects_empty_series` |

Quy ước dữ liệu:
- Field JSON: **snake_case** khớp [API Contract](../../contracts/api/API_CONTRACT.md) cho endpoint `/internal/v1`.
- Không tự đổi tên field của contract; nếu cần alias dùng `Field(alias=...)` và ghi rõ.
- Enum dùng `str, Enum` và serialize theo value; không trả `int` cho enum.
- Giữ thuật ngữ domain gốc: `flock`, `house`, `telemetry`, `forecast`, `anomaly`, `risk`, `recommendation`.

### 3. Cấu trúc package (bắt buộc) 📦

```text
services/ai/
├── app/
│   ├── main.py            # tạo FastAPI app, mount router
│   ├── api/               # router theo miền, không chứa thuật toán
│   │   ├── health.py
│   │   ├── vision.py
│   │   ├── timeseries.py
│   │   └── risk.py
│   ├── schemas/           # Pydantic request/response
│   ├── services/          # orchestration use case (job, model lifecycle)
│   ├── pipelines/         # thuật toán thuần
│   │   ├── vision/
│   │   ├── anomaly/
│   │   ├── forecasting/
│   │   └── risk/
│   ├── models/            # registry metadata + loader
│   └── core/              # config, logging, errors
├── tests/
├── scripts/               # CLI: evaluation, dataset build
└── artifacts/             # KHÔNG commit
```

Quy tắc:
- Router chỉ validate request, gọi service, trả response. Không đọc file, không chạy model trực tiếp.
- `pipelines/` là hàm thuần (pure) khi có thể: input rõ ràng, không side effect, test được không cần FastAPI.
- `models/` quản lý load/cache/version; pipeline không tự `torch.load` rải rác.
- `core/` chứa `Settings`, logging, exception gốc; **không** chứa logic AI.
- Không import chéo giữa các nhánh `pipelines/*`; chia sẻ qua `pipelines/common/` hoặc `core/`.

### 4. Router và schema 🔀

```python
router = APIRouter(prefix="/vision", tags=["vision"])

@router.post("/analyze", response_model=AnalyzeImageResponse)
async def analyze_image(payload: AnalyzeImageRequest) -> AnalyzeImageResponse:
    return vision_service.analyze(payload)
```

- Mọi endpoint khai báo `response_model` và `status_code` rõ ràng.
- Prefix router theo miền; prefix toàn cục `/internal/v1` gắn ở `main.py` (hiện có).
- Request/response là Pydantic model `BaseModel`; **không** nhận/trả `dict` tự do ở biên.
- Dùng `Field(..., ge=..., le=..., max_length=...)` để chặn input; giới hạn kích thước file/thời lượng xử lý ở schema.
- Model cấu hình `model_config = ConfigDict(extra="forbid")` cho request để phát hiện field lạ.
- Không trả stack trace; lỗi đi qua exception handler chung ở `core/errors.py`.
- Endpoint nặng (video, training) chạy trong `BackgroundTask`/job; **không** giữ request mở (xem mục 9 tài liệu gốc).
- Endpoint nội bộ: chỉ gọi từ Backend; không tự thêm auth công khai nếu chưa có quyết định.

### 5. Kiểu dữ liệu và thời gian ⏱️

- Type hint bắt buộc cho mọi hàm public; `mypy`/`pyright` chạy ở chế độ strict cho `app/` (khuyến nghị, chưa bật mặc định).
- Không dùng `Any` trừ khi bọc thư viện bên thứ ba; nếu dùng phải có comment lý do.
- Thời gian: `datetime` aware (UTC), serialize ISO-8601; **không** dùng timestamp naive.
- Số đo cảm biến: `float` kèm `unit` tường minh; không trả số không đơn vị.
- Kết quả model luôn kèm `model_name`, `model_version`, `generated_at`, `result_schema_version` (mục 4 tài liệu gốc).

### 6. Cấu hình và secret 🔐

- `app/core/config.py` dùng `pydantic-settings`; đọc env (`AI_SERVICE_PORT`, đường dẫn artifact, device).
- Không hardcode đường dẫn tuyệt đối của máy dev; dùng `Path` tương đối + biến môi trường.
- Không commit model weights (`*.pt`, `*.onnx`, `*.pth` đã ignore), dataset thô hay file media.
- Giá trị mặc định trong `Settings` chỉ dành cho local và phải an toàn (ví dụ model path rỗng → trả lỗi rõ, không crash import).

### 7. Logging và lỗi 📝❌

- `logging` chuẩn, logger theo module: `logger = logging.getLogger(__name__)`; không `print`.
- Log có `request_id`/`job_id`; log thời gian inference, VRAM/RAM nếu đo được.
- Không log nội dung ảnh/video, không log dữ liệu cá nhân.
- Exception phân tầng: `AppError` (base) → `ValidationError`, `ModelNotLoadedError`, `InferenceError`, `UpstreamUnavailableError`; handler map sang HTTP status và body lỗi có `code`.
- Không `except Exception: pass`.

### 8. Format, lint và type ✨🧹

- `ruff` là công cụ duy nhất cho lint + format: `line-length = 100`, `target-version = "py311"` (đồng bộ `pyproject.toml`).
- Rule set tối thiểu: `E,F,I,UP,B,SIM` (mở rộng dần, không tắt rule không lý do).
- `make ai-format` = `uv run ruff format .`; `make ai-lint` = `uv run ruff check .`; cả hai phải sạch trước PR.
- Import theo thứ tự ruff/isort: stdlib → third-party → first-party `app.*`.
- Không để code chết, biến không dùng, `# noqa` không kèm lý do.

### 9. Test ✅

- `pytest`; test đặt trong `tests/`, mirror cấu trúc `app/`.
- Test API dùng `fastapi.testclient.TestClient` (đã có `httpx` trong dev group).
- Pipeline test bằng dữ liệu tổng hợp nhỏ, cố định seed; **không** phụ thuộc GPU cho test mặc định — có marker `@pytest.mark.gpu` và skip khi không có CUDA.
- Không gọi model thật trong unit test; dùng fake/stub theo `DetectorProtocol`.
- Test đánh giá model tách riêng (`scripts/` hoặc `tests/evaluation/`), chạy thủ công, ghi metric vào artifact.
- Không `time.sleep`; dùng `freezegun`/inject clock khi cần kiểm tra thời gian.

### 10. Hiệu năng và tài nguyên ⚡

- Không load model trong mỗi request; cache theo `lru_cache`/singleton ở `models/registry.py`.
- Đo và log thời gian inference; giới hạn batch và độ phân giải theo mục 10 tài liệu gốc (RTX 3050 4 GB).
- Giải phóng tensor/buffer sau job dài; không giữ toàn bộ video trong RAM.
- Có CPU fallback cho smoke test; ghi rõ thiết bị đã dùng trong kết quả.

### 11. Checklist review nhanh 📋

- [ ] Router mỏng, logic ở `services/`/`pipelines/`.
- [ ] Schema Pydantic có validation và `extra="forbid"`.
- [ ] Kết quả có `model_version`, `generated_at`, `result_schema_version`.
- [ ] Không import nặng top-level; model được cache.
- [ ] `ruff check` + `ruff format --check` sạch; test pass.
- [ ] Không commit artifact/weight/dataset.
- [ ] Docs/contract cập nhật nếu output đổi.