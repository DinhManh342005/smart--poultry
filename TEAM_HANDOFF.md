# Team Handoff — Smart Poultry 4-Week Sprint

**Generated:** 2026-12-06
**All contracts, schemas, migrations, and ADRs are ready.**
**Team members can start implementation immediately.**

---

## 📦 What's Been Created

### 1. AI Service (TV1 — Mạnh) — `/services/ai/`
```
services/ai/
├── app/
│   ├── main.py                    # FastAPI app, lifespan, exception handlers
│   ├── api/                       # HTTP routers (internal/v1)
│   │   ├── health.py              # GET /health, /health/ready, /health/live
│   │   ├── vision.py              # POST /vision/detect
│   │   ├── timeseries.py          # POST /timeseries/anomaly, /timeseries/forecast
│   │   └── risk.py                # POST /risk/evaluate
│   ├── schemas/                   # Pydantic request/response (snake_case JSON)
│   │   ├── common.py              # BaseAIResponse, ModelInfo, WarningInfo
│   │   ├── vision.py              # AnalyzeImageRequest/Response, Detection, RegionConfig
│   │   ├── timeseries.py          # Anomaly/Forecast Request/Response
│   │   └── risk.py                # RiskRequest/Response, Recommendation, Evidence
│   ├── services/                  # Business logic orchestration
│   │   ├── model_registry.py      # Lazy loading, caching, versioning
│   │   ├── vision_service.py      # Frame sampling → detection → region mapping
│   │   ├── timeseries_service.py  # Statistical anomaly + baselines + ARIMA
│   │   └── risk_service.py        # Aggregation + recommendations
│   ├── pipelines/                 # Pure functions (testable without FastAPI)
│   │   ├── vision/
│   │   │   ├── detector.py        # YOLO inference, NMS, IoU
│   │   │   ├── region_mapper.py   # Center-point policy (DEC-013)
│   │   │   └── frame_sampler.py   # Uniform/fixed-count sampling
│   │   ├── anomaly/
│   │   │   ├── rule_baseline.py   # Z-score + IQR + rate-of-change
│   │   │   └── statistical.py     # Isolation Forest (optional)
│   │   ├── forecasting/
│   │   │   ├── persistence.py     # Persistence, MA, SES, evaluation
│   │   │   └── moving_average.py  # ARIMA, baseline selection
│   │   └── risk/
│   │       ├── aggregator.py      # Sensor/forecast/vision/flock → risk level
│   │       └── recommender.py     # Rule-based action catalog
│   └── core/
│       ├── config.py              # pydantic-settings, env vars
│       ├── errors.py              # AppError hierarchy
│       └── logging.py             # Structured logging with request_id
├── scripts/                       # Evaluation CLI (run manually)
│   ├── evaluate_vision.py         # mAP, precision, recall, counting MAE
│   ├── evaluate_forecast.py       # Rolling MAE/RMSE, horizon evaluation
│   └── evaluate_anomaly.py        # Precision/Recall/F1, false alert rate, delay
├── pyproject.toml                 # uv deps, ruff, pytest config
└── README.md                      # Setup, run, API examples
```

**TV1 Start Here:**
1. `cd services/ai && uv sync`
2. Place YOLO model at `artifacts/models/yolov8n.pt` (or set `YOLO_MODEL_PATH`)
3. `uv run uvicorn app.main:app --reload --port 8000`
4. Test: `curl http://localhost:8000/internal/v1/health`
5. Week 1: Run evaluation scripts on sample data, tune thresholds

---

### 2. Backend Migration (TV2 — Đạt) — `/services/backend/`
```
services/backend/src/main/resources/db/migration/
└── V1__init_schema.sql            # Complete schema (29 tables, UUID PKs)
```

**Covers all modules:**
- Identity: users, roles, user_roles, user_house_assignments
- Farm: farms, houses, house_thresholds, house_devices
- Flock: flocks, flock_daily_records, flock_events
- Care: feed_types, feed_records, water_records, care_schedules, care_records, vaccinations
- IoT: devices, sensor_readings, device_commands
- Media/AI: media_files, analysis_jobs, analysis_results
- Alert: alerts
- Control: control_modes, control_policies, control_decisions
- Knowledge: knowledge_articles
- Audit: audit_logs

**TV2 Start Here:**
1. Add Flyway to `pom.xml` (see ADR-003)
2. `mvn flyway:clean flyway:migrate` — verify on clean MySQL
3. Implement JPA entities from migration
4. Week 1: Identity + Farm + Flock CRUD + Auth (JWT)

---

### 3. Contracts & ADRs (Shared Reference)

#### IoT Contracts
| File | Purpose |
|------|---------|
| `docs/contracts/iot/TELEMETRY_CONTRACT.md` | POST `/api/v1/iot/telemetry` — payload, validation, retry logic |
| `docs/contracts/iot/COMMAND_CONTRACT.md` | Command creation, device polling, ACK flow, safety validation |

#### Backend Contracts
| File | Purpose |
|------|---------|
| `docs/contracts/backend/FARM_OPERATIONS_SCHEMA.md` | FEED/WATER/CARE/KNOWLEDGE entities, DTOs, endpoints, validation, V2 migration SQL |

#### Architecture Decisions (ADR)
| ADR | Decision |
|-----|----------|
| `ADR-001` | UUID v7 for all primary keys |
| `ADR-003` | Flyway for migrations (SQL-based) |
| `ADR-013` | Vision region overlap = center point |
| `ADR-014` | Forecast: 10min horizon, 1min sampling, 60min history |
| `ADR-018` | Alert severity: INFO / WARNING / CRITICAL |

---

## 🎯 Week 1 Priorities by Role

### TV1 (AI) — Mạnh
- [ ] Run AI Service locally, verify health endpoint
- [ ] Download test images, run `evaluate_vision.py` on sample data
- [ ] Generate synthetic sensor data, run `evaluate_anomaly.py` and `evaluate_forecast.py`
- [ ] Tune detection confidence threshold, anomaly sensitivity
- [ ] Document model version, dataset source, limitations

### TV2 (Backend Core) — Đạt
- [ ] Add Flyway dependency, configure `application.yml`
- [ ] Run `V1__init_schema.sql` on MySQL (Docker: `make infra-up`)
- [ ] Implement Identity module: User, Role, JWT login/logout
- [ ] Implement Farm/House/Flock CRUD with validation
- [ ] Publish Swagger at `http://localhost:8080/swagger-ui.html`

### TV3 (IoT + Farm Ops) — Thiều
- [ ] Review `TELEMETRY_CONTRACT.md` — implement ESP32/Wokwi JSON sender
- [ ] Review `COMMAND_CONTRACT.md` — implement command polling + ACK
- [ ] Review `FARM_OPERATIONS_SCHEMA.md` — align on Care/Feed/Water/KNOWLEDGE entities
- [ ] Build Wokwi project with 2-zone sensor simulation
- [ ] Test telemetry → Backend (use TV2's `/iot/telemetry` endpoint)

---

## 🔗 Integration Touchpoints (Week 2+)

| From | To | Contract | Endpoint |
|------|-----|----------|----------|
| TV3 (IoT) | TV2 (Backend) | Telemetry | `POST /api/v1/iot/telemetry` |
| TV2 (Backend) | TV1 (AI) | Vision | `POST /internal/v1/vision/detect` |
| TV2 (Backend) | TV1 (AI) | Anomaly | `POST /internal/v1/timeseries/anomaly` |
| TV2 (Backend) | TV1 (AI) | Forecast | `POST /internal/v1/timeseries/forecast` |
| TV2 (Backend) | TV1 (AI) | Risk | `POST /internal/v1/risk/evaluate` |
| TV2 (Backend) | TV3 (IoT) | Command | `POST /api/v1/devices/{id}/commands` + polling |
| TV3 (IoT) | TV2 (Backend) | ACK | `POST /api/v1/devices/{id}/commands/{id}/ack` |

---

## ✅ Definition of Done (Per Spec)

| Module | Must Have |
|--------|-----------|
| **AI Service** | All 4 endpoints return structured JSON with `model_version`, `generated_at`, `request_id`; evaluation scripts produce metrics |
| **Backend** | Flyway migration passes; JWT auth; CRUD APIs documented in Swagger; telemetry ingestion stores readings |
| **IoT** | Wokwi sends valid telemetry (messageId dedup); receives commands; sends ACK with actual state |
| **Farm Ops** | Feed/Water/Care/KNOWLEDGE CRUD APIs working; validation rules enforced; source_type on every record |
| **Integration** | Telemetry → Anomaly → Alert → Recommendation → Command → ACK flow works end-to-end |

---

## 🚨 Blockers to Resolve Early

1. **TV2 → TV3**: TV2 must implement `/iot/telemetry` and `/devices/{id}/commands` endpoints before TV3 can integrate
2. **TV1 → TV2**: TV1 must have `/internal/v1/*` endpoints running before TV2 can call them
3. **TV2 → TV1**: TV2 needs AI Service URL (`AI_SERVICE_URL` env var) for integration

**Recommended**: TV2 deploys mock AI endpoints first (return static JSON), TV1 replaces with real implementation.

---

## 📞 Daily Sync
- **Time:** 9:00 AM (15 min)
- **Format:** Blocker → What I did → What I'm doing → Need help?
- **Shared:** Google Sheet / Notion for task tracking

---

## 🌐 Phase 1 Shared Integration (Local Host + Backblaze B2 + ngrok)

### 1. Shared API Endpoint (khi host đang bật)
- **Base API URL:** `https://growing-cost-radial.ngrok-free.dev/api/v1`
- **Swagger UI:** `https://growing-cost-radial.ngrok-free.dev/swagger-ui/index.html`
- **Health check:** `https://growing-cost-radial.ngrok-free.dev/api/v1/health`
- **Header bắt buộc cho mọi client (Web / Android / Desktop / ESP32):**
  ```text
  ngrok-skip-browser-warning: true
  ```
  (Backend CORS đã mở sẵn header này trong `SecurityConfig.java`).

### 2. Luồng Upload Media trực tiếp lên Backblaze B2 (`MEDIA_STORAGE_TYPE=s3`)
1. `POST /api/v1/media/upload-ticket` (JWT) → nhận `{ mediaId, objectKey, uploadUrl, requiredHeaders, expiresAt, status: "PENDING" }`.
2. Client `PUT` trực tiếp byte ảnh/video lên `uploadUrl` kèm `Content-Type` khớp `requiredHeaders`.
3. `POST /api/v1/media/{mediaId}/complete` (JWT) → Backend kiểm tra `HeadObject` trên B2 và chuyển `status: "READY"`.
4. Xem ảnh/video: `GET /api/v1/media/{mediaId}/content` trả `302 Found` redirect tới presigned GET URL ngắn hạn.
5. Tạo job AI: `POST /api/v1/media/{mediaId}/analysis-jobs` với `{ "taskType": "DETECTION" }`.

### 3. Chế độ làm việc độc lập (khi host tắt máy)
Thành viên có thể tự chạy Backend + MySQL local bằng:
1. Copy `infra/.env.example` → `infra/.env` và đặt `MEDIA_STORAGE_TYPE=local`.
2. Chạy `make up` (hoặc `docker compose -f infra/compose.yaml up -d mysql backend`).
3. Trỏ client về `http://localhost:8080/api/v1`. Khi nghỉ chạy `make down` (**không** dùng `-v` để giữ dữ liệu MySQL).

---

## 📚 Key References
- `docs/01_SRS_REQUIREMENTS.md` — Requirements (REQ-*)
- `docs/specifications/ai/AI_SPECIFICATION.md` — AI details
- `docs/specifications/backend/BACKEND_SPECIFICATION.md` — Backend details
- `docs/contracts/api/API_CONTRACT.md` — All REST endpoints
- `docs/decisions/ADR-*.md` — Architecture decisions

---

**Ready to start. Good luck team! 🚀**