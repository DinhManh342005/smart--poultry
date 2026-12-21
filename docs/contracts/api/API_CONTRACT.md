# DOC-07 — API Contract

## 1. General conventions

- Base path: `/api/v1`.
- Content type: `application/json; charset=utf-8`.
- Authentication: Bearer access token for user endpoints; device authentication mechanism is `TBD`.
- Timestamp: ISO-8601 with timezone; server stores UTC.
- Pagination: `page` (0-based), `size`, `sort`.
- IDs are opaque to clients.
- All request/response examples are illustrative until marked Approved.

## 2. Standard response

Success:
```json
{
  "success": true,
  "data": {},
  "meta": {"requestId": "req-123"},
  "error": null
}
```

Failure:
```json
{
  "success": false,
  "data": null,
  "meta": {"requestId": "req-123"},
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": []
  }
}
```

## 3. Endpoint catalogue

### Identity
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/login` | Login |
| POST | `/auth/logout` | Logout |
| GET | `/users/me` | Current profile |
| PATCH | `/users/me` | Update own profile |
| GET | `/admin/users` | List users |
| POST | `/admin/users` | Create user |
| PATCH | `/admin/users/{userId}` | Update user |
| PATCH | `/admin/users/{userId}/status` | Lock/unlock |
| GET | `/admin/audit-logs` | Query sensitive action audit trail (ADMIN) |

### Farm / House
| Method | Path | Purpose |
|---|---|---|
| GET | `/farms` | List farms |
| POST | `/farms` | Create farm |
| GET | `/farms/{farmId}` | Farm detail |
| PATCH | `/farms/{farmId}` | Update farm |
| GET | `/houses` | List/filter houses |
| POST | `/houses` | Create house |
| GET | `/houses/{houseId}` | House detail |
| PATCH | `/houses/{houseId}` | Update house |
| GET | `/houses/{houseId}/overview` | House summary |
| GET | `/houses/{houseId}/thresholds` | List house metric thresholds |
| PUT | `/houses/{houseId}/thresholds` | Configure house metric thresholds |

### Flock
| Method | Path | Purpose |
|---|---|---|
| GET | `/flocks` | List/filter flocks |
| POST | `/flocks` | Create flock |
| GET | `/flocks/{flockId}` | Flock detail |
| PATCH | `/flocks/{flockId}` | Update flock |
| POST | `/flocks/{flockId}/daily-records` | Add daily record |
| GET | `/flocks/{flockId}/daily-records` | Query timeline |
| POST | `/flocks/{flockId}/events` | Add flock event |
| GET | `/flocks/{flockId}/events` | List flock events |
| POST | `/flocks/{flockId}/complete` | Complete flock |

### Care
| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/feed-types` | Feed catalogue |
| GET/POST | `/flocks/{flockId}/feed-records` | Feed records |
| GET/POST | `/flocks/{flockId}/water-records` | Water records |
| GET/POST | `/flocks/{flockId}/care-schedules` | Care schedules |
| POST | `/care-schedules/{scheduleId}/records` | Record completion |
| GET | `/flocks/{flockId}/care-records` | Care history |
| GET/POST | `/flocks/{flockId}/vaccinations` | Vaccination records |

### IoT
| Method | Path | Purpose |
|---|---|---|
| POST | `/iot/telemetry` | Ingest telemetry |
| GET | `/houses/{houseId}/sensors/latest` | Latest readings |
| GET | `/houses/{houseId}/sensors/history` | Historical readings |
| GET | `/devices` | List devices |
| POST | `/devices` | Register device |
| GET | `/devices/{deviceId}` | Device detail/status |
| PATCH | `/devices/{deviceId}` | Update device metadata/status |

### Media / AI
| Method | Path | Purpose |
|---|---|---|
| POST | `/media` | Upload media |
| GET | `/media` | List media |
| GET | `/media/{mediaId}` | Media metadata |
| GET | `/media/{mediaId}/content` | Stream media file bytes |
| POST | `/media/{mediaId}/analysis-jobs` | Create analysis job |
| GET | `/analysis-jobs/{jobId}` | Job status |
| GET | `/analysis-jobs/{jobId}/result` | Analysis result |
| POST | `/ai/anomaly-analysis` | Optional on-demand analysis |
| POST | `/ai/forecast` | Optional on-demand forecast |
| POST | `/ai/risk-evaluation` | Holistic house risk evaluation & advisory recommendations |

### Alert
| Method | Path | Purpose |
|---|---|---|
| GET | `/alerts` | List/filter alerts |
| GET | `/alerts/{alertId}` | Alert detail |
| POST | `/alerts/{alertId}/acknowledge` | Acknowledge |
| POST | `/alerts/{alertId}/status` | Update processing state |

### Control
| Method | Path | Purpose |
|---|---|---|
| GET | `/houses/{houseId}/control-mode` | Current mode |
| PUT | `/houses/{houseId}/control-mode` | Change mode |
| GET | `/houses/{houseId}/control-policies` | List policies |
| POST | `/houses/{houseId}/control-policies` | Create policy |
| PUT | `/houses/{houseId}/control-policies/{policyId}` | Update policy |
| GET | `/houses/{houseId}/recommendations` | List AI-assisted recommendations/decisions |
| POST | `/devices/{deviceId}/commands` | Request command |
| GET | `/devices/{deviceId}/commands` | Command history |
| POST | `/recommendations/{recommendationId}/accept` | Accept AI suggestion |
| POST | `/recommendations/{recommendationId}/reject` | Reject AI suggestion |

### Knowledge
| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/knowledge-articles` | Curated husbandry/disease reference articles |
| GET | `/knowledge-articles/{idOrSlug}` | Article detail |
| PATCH | `/knowledge-articles/{articleId}` | Update/publish article |

### Reporting
| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard/summary` | Dashboard |
| GET | `/reports/flocks/{flockId}` | Flock report |
| GET | `/reports/houses/{houseId}/environment` | Environment report |
| GET | `/reports/control-history` | Control history |

### Simulation & Health
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness probe (public) |
| GET | `/health/ready` | Readiness probe verifying database connectivity (public) |
| GET | `/simulation/clock` | Read current global simulation clock (`REALTIME` / `SIMULATED`, readable by clients & IoT simulator) |
| PUT | `/simulation/clock` | Update/advance/reset simulation clock (`ADMIN` / `FARM_MANAGER`, `DEC-011`) |

## 4. Inter-service AI contract

Backend → AI Service:
- `POST /internal/v1/vision/detect`
- `POST /internal/v1/timeseries/anomaly`
- `POST /internal/v1/timeseries/forecast`
- `POST /internal/v1/risk/evaluate`

AI Service responses must include:
- `requestId`
- `taskType`
- `modelName`
- `modelVersion`
- `generatedAt`
- `resultSchemaVersion`
- structured `result`
- structured `warnings`/`limitations`

Exact Pydantic schemas and OpenAPI definitions must be added before parallel implementation of BE and AI. This document currently provides the endpoint inventory, not the final field-by-field contract.

## 5. Idempotency and retry

- Telemetry ingestion uses `messageId` or idempotency key.
- Device command creation uses idempotency key.
- Job creation should prevent duplicate job creation on client retry where appropriate.
- Retry policy must distinguish transient failures from invalid input.
- Never retry actuator command blindly without checking command status/idempotency.

## 6. API completion checklist

For every endpoint, add:
- Purpose and requirement IDs.
- Auth requirement and permission.
- Path/query parameters.
- Request schema and validation.
- Success response schema.
- Error codes/statuses.
- Pagination/filter behavior.
- Idempotency/retry semantics.
- Example request/response.
- Contract tests or OpenAPI definition.

## Chi tiết bổ sung — Request/Response chi tiết

Tất cả timestamp dùng ISO-8601 có múi giờ, backend lưu UTC. Base path: `/api/v1`.

### Envelope chuẩn (áp dụng mọi endpoint)

**Thành công:**
```json
{
  "success": true,
  "data": {},
  "meta": { "requestId": "req-123", "timestamp": "2026-12-02T10:00:00Z" },
  "error": null
}
```

**Thất bại:**
```json
{
  "success": false,
  "data": null,
  "meta": { "requestId": "req-123", "timestamp": "2026-12-02T10:00:00Z" },
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [ { "field": "email", "issue": "invalid format" } ]
  }
}
```

Mã lỗi chuẩn: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `RESOURCE_NOT_FOUND`, `RESOURCE_CONFLICT`, `BUSINESS_RULE_VIOLATION`, `DEVICE_UNAVAILABLE`, `AI_SERVICE_UNAVAILABLE`, `AI_RESPONSE_INVALID`, `INTERNAL_ERROR`. Không dùng HTTP 200 cho lỗi nghiệp vụ.

### Identity

**POST /auth/login**
Request:
```json
{ "username": "string", "password": "string" }
```
Response data:
```json
{ "accessToken": "string", "refreshToken": "string", "expiresIn": 3600, "user": { "id": "...", "username": "...", "roles": ["ADMIN"] } }
```

**POST /auth/logout**
Request: `{ "refreshToken": "string" }`. Response data: `{}`.

**GET /users/me**
Response data: `{ "id": "...", "username": "...", "email": "...", "roles": [...], "houseAssignments": [...] }`.

**PATCH /users/me**
Request: các trường có thể cập nhật (email, fullName...). Response data: user đã cập nhật.

**Admin: GET/POST /admin/users, PATCH /admin/users/{userId}, PATCH /admin/users/{userId}/status**
Response data: danh sách/chi tiết user; status lock/unlock.

### Farm / House

**GET /farms** — params: page, size, name, status (mặc định sắp xếp `createdAt DESC`).
Response data: `{ content: [...], totalElements, totalPages, page, size }`.
Item farm: `{ id, code, name, address, status, createdAt, updatedAt }`.

**POST /farms**
Request: `{ code, name, address?, status? }`. Response: farm đã tạo.

**GET /farms/{farmId}**
Response: chi tiết farm.

**PATCH /farms/{farmId}**
Request: các trường cho phép cập nhật.

**GET /houses** — params: page, size, farmId, status.
Response: danh sách house kèm farm.

**POST /houses**
Request: `{ farmId, code, name, capacity, status }`. Response: house đã tạo.

**GET /houses/{houseId}**
Response: chi tiết house.

**PATCH /houses/{houseId}**

**GET /houses/{houseId}/overview**
Response: `{ house, deviceCount, flockCount, openAlertCount, latestSensors: [...], activeFlock? }`.

### Flock

**GET /flocks** — params: page, size, houseId, status, breedType.
Response: danh sách flock.

**POST /flocks**
Request: `{ houseId, code, breedType?, startDate, initialCount, sourceType }`. Response: flock đã tạo.

**GET /flocks/{flockId}**
Response: chi tiết flock kèm tuổi đàn, giai đoạn phát triển.

**PATCH /flocks/{flockId}**

**POST /flocks/{flockId}/daily-records**
Request: `{ recordDate, currentCount, averageWeight?, feedAmount?, waterAmount?, sourceType, notes? }`. Response: bản ghi đã tạo.

**GET /flocks/{flockId}/daily-records** — params: from, to.
Response: timeline theo ngày.

**POST /flocks/{flockId}/events**
Request: `{ eventType, quantity, occurredAt, reason?, sourceType }`. Response: event đã tạo.

**GET /flocks/{flockId}/events**
Response: danh sách sự kiện của đàn.

**POST /flocks/{flockId}/complete**
Response: flock đã đóng.

### Care

**GET/POST /feed-types**
Item: `{ id, name, description?, unit }`.

**GET/POST /flocks/{flockId}/feed-records**
Request: `{ recordDate, amount, unit, feedTypeId }`. Response: bản ghi đã tạo.

**GET/POST /flocks/{flockId}/water-records**
Request: `{ recordDate, amount, unit }`.

**GET/POST /flocks/{flockId}/care-schedules**
Request: `{ title, type, scheduledAt, assignee?, description? }`.

**POST /care-schedules/{scheduleId}/records**
Request: `{ completedAt, result, note? }`. Response: completion record.

**GET /flocks/{flockId}/care-records**

**GET/POST /flocks/{flockId}/vaccinations**
Request: `{ vaccineName, vaccineType?, manufacturer?, batchNumber?, administeredAt, dosage?, route?, notes?, sourceType? }`. Response: bản ghi tiêm phòng đã tạo.

### Knowledge

**GET /knowledge-articles** — params: category, q, publishedOnly, page, size.
Response: danh sách bài viết tham khảo (`referenceOnly: true`, kèm `sourceReference`, `sourceType`, `updatedAt`).

**GET /knowledge-articles/{idOrSlug}**
Response: chi tiết bài viết tham khảo.

**POST /knowledge-articles**
Request: `{ title, slug?, content, category, applicableStages?, sourceReference, sourceType, tags?, published? }`.

**PATCH /knowledge-articles/{articleId}**
Request: cập nhật nội dung / trạng thái xuất bản của bài viết.

### IoT

**POST /iot/telemetry**
Request (một đợt có thể chứa nhiều readings):
```json
{
  "deviceId": "string",
  "houseId": "string",
  "messageId": "unique-message-id",
  "measuredAt": "2026-12-01T10:15:00Z",
  "sourceType": "SIMULATED",
  "readings": [
    { "metric": "TEMPERATURE", "value": 29.4, "unit": "CEL" },
    { "metric": "HUMIDITY", "value": 68.0, "unit": "PERCENT" }
  ]
}
```
Response data: `{ accepted: true, messageId, storedCount }`. Duplicate `messageId` → không lưu lần thứ hai.

**GET /houses/{houseId}/sensors/latest**
Response: `{ houseId, sensors: [ { deviceId, metric, value, unit, measuredAt, receivedAt, qualityStatus } ] }`.

**GET /houses/{houseId}/sensors/history** — params: metric, from, to, page.
Response: danh sách readings theo thời gian.

**GET /devices**
Response: danh sách thiết bị kèm trạng thái.

**POST /devices**
Request: `{ houseId, deviceCode, deviceType, protocol?, configuration? }`.

**GET /devices/{deviceId}**
Response: chi tiết thiết bị, trạng thái kết nối, lastSeen.

### Media / AI

**POST /media/upload-ticket** *(ADR-004 — chế độ `MEDIA_STORAGE_TYPE=s3`)* — xin URL upload trực tiếp lên Backblaze B2 / S3.
Request: `{ originalFilename, contentType, fileSize, houseId?, flockId?, sourceType?, sourceDataset?, capturedAt? }`.
Response data: `{ mediaId, objectKey, uploadUrl, requiredHeaders, expiresAt, status: "PENDING" }`.

**POST /media/{mediaId}/complete** *(ADR-004)* — xác nhận đã upload lên B2/S3; Backend kiểm tra `HeadObject` (tồn tại, dung lượng <= 50 MB) và chuyển trạng thái `PENDING -> READY`.
Response data: `MediaFileResponse` (`status: "READY"`, `storageProvider: "S3"`).

**POST /media** — multipart upload (đường tương thích cho `MEDIA_STORAGE_TYPE=local` / dev).
Request fields: file, houseId?, flockId?, sourceType, sourceDataset?.
Response data: `{ id, storageKey, mediaType, fileSize, storageProvider, status, sourceType, createdAt }`.

**GET /media** — params: houseId, flockId, mediaType, sourceType.
Response: danh sách media metadata.

**GET /media/{mediaId}**
Response: metadata chi tiết.

**GET /media/{mediaId}/content**
Response: khi `storageProvider=S3` (Backblaze B2 / R2) trả `302 Found` redirect sang presigned GET URL ngắn hạn; khi `storageProvider=LOCAL` trả luồng byte file ảnh/video kèm `Content-Type` tương ứng.

**POST /media/{mediaId}/analysis-jobs**
Request: `{ taskType, modelName?, modelVersion?, parameters? }`.
Response data: `{ jobId, status, taskType, createdAt }`.

**GET /analysis-jobs/{jobId}**
Response: `{ id, taskType, status, modelName, modelVersion, startedAt, completedAt, error? }`.

**GET /analysis-jobs/{jobId}/result**
Response: `{ jobId, resultSchemaVersion, result, artifactStorageKey?, createdAt }`.

**POST /ai/anomaly-analysis**
Request: `{ houseId, from, to, metrics[] }`.
Response: `{ anomalyScore, flags[], evidence[], modelName, modelVersion, generatedAt }`.

**POST /ai/forecast**
Request: `{ houseId, metric, horizonMinutes, historyMinutes? }`.
Response: `{ targetTime, horizonSeconds, value, uncertainty?, forecasts[], baselineComparison?, modelName, modelVersion, generatedAt }`.

**POST /ai/risk-evaluation**
Request: `{ houseId, forecasts?, regionObservations? }`.
Response: `{ houseId, flockId?, flockAgeDays?, flockStage?, level, evidence[], recommendations[], contributingFactors, ruleVersion, modelName, modelVersion, generatedAt }`.

### Inter-service AI (Backend → AI Service)

Base path nội bộ: `/internal/v1` (JSON sử dụng `snake_case` theo `AI_SPECIFICATION.md`).

Xác thực liên dịch vụ (theo ADR-004): khi biến môi trường `AI_INTERNAL_TOKEN` được cấu hình, mọi request từ Backend tới `/internal/v1/*` (trừ `/internal/v1/health`) phải gửi header `X-AI-Internal-Token` khớp token này. Request thiếu hoặc sai token trả `401 Unauthorized`.

Mọi endpoint suy luận đều trả envelope `BaseAIResponse`:
`{ request_id, task_type, model_name, model_version, generated_at, result_schema_version, result, warnings[] }`.

**GET /internal/v1/health**
Response: `{ status: "UP" | "DEGRADED", service: "ai-service", version, models_loaded: { yolo, anomaly, forecast, risk } }`.

**POST /internal/v1/vision/detect**
Request: `{ job_id, media_url, sampling_policy?, confidence_threshold?, max_frames_per_video?, save_annotated?, region_config?: [ { region_id, name, polygon?, rect?, overlap_policy? } ] }`.
Response `result`: `{ detections: [ { frame_index, timestamp_ms, class_id, class_name, confidence, bbox: { x, y, w, h }, image_width, image_height, region_id?, region_name? } ], sampled_frame_stats, count_per_frame, region_distribution, dense_clusters: [ { cluster_id, frame_index, member_count, centroid_x, centroid_y, spread_radius } ], annotated_artifacts: [], processing_time_ms, frames_processed, media_width, media_height, media_duration_sec? }`.

**POST /internal/v1/timeseries/anomaly**
Request: `{ house_id, metric, series: [ { measured_at, value, quality? } ], model_name?, sensitivity? }`.
Response `result`: `{ metric, anomaly_score, flags: [ { timestamp, value, expected_range: [min, max], anomaly_score, severity, rule_triggered } ], evaluated_window, evidence, model_or_rule_version, baseline_method }`.

**POST /internal/v1/timeseries/forecast**
Request: `{ house_id, metric, horizon_minutes, history: [ { measured_at, value, quality? } ], model_name? }`.
Response `result`: `{ metric, horizon_minutes, forecasts: [ { target_time, horizon_seconds, value, uncertainty? } ], input_window, baseline_comparison: { selected_model, best_statistical_baseline, holdout_metrics, persistence_mae, moving_average_mae, chronos_bolt_tiny_mae? } }`.

**POST /internal/v1/risk/evaluate**
Request: `{ house_id, sensor_values: [ { metric, value, unit, measured_at, quality?, threshold_config? } ], forecasts?: [ { metric, horizon_minutes, predicted_value, trend, confidence, predicted_time? } ], region_observations?: [ { region_id, region_name, chicken_count, density_ratio, distribution_uniformity, observed_at? } ], flock_age_days?, flock_stage? }`.
Response `result`: `{ level: "NORMAL" | "ATTENTION" | "PRIORITY_CHECK", evidence[], source_timestamps[], recommendations: [ { action_code, target_type, target_id, reason, evidence[], valid_until, requires_human_approval, safety_constraints[], priority } ], contributing_factors, rule_version }`.

### Alert

**GET /alerts** — params: status, severity, houseId, from, to, page.
Response: danh sách alert.

**GET /alerts/{alertId}**
Response: chi tiết alert kèm evidence.

**POST /alerts/{alertId}/acknowledge**
Request: `{ actorId? }`. Response: alert đã cập nhật.

**POST /alerts/{alertId}/status**
Request: `{ status: "IN_PROGRESS/RESOLVED/DISMISSED", actorId? }`.

### Control

**GET /houses/{houseId}/control-mode**
Response: `{ houseId, mode: "MANUAL/AI_ASSISTED/AUTOMATIC", policyId?, enabled }`.

**PUT /houses/{houseId}/control-mode**
Request: `{ mode: "MANUAL" | "AI_ASSISTED" | "AUTOMATIC", policyId?, enabled? }` (chỉ `ADMIN` / `FARM_MANAGER`). Khi chọn `AUTOMATIC` (`DEC-015`), chuồng bắt buộc phải có `control_policy` hợp lệ đang `active`; Backend sẽ tự đánh giá telemetry `GOOD` theo ngưỡng chuồng (`house_thresholds`), tôn trọng `safetyBounds`, hysteresis, cooldown, manual override và ghi đủ `control_decisions` + `audit_logs`. Response: mode đã thay đổi.

**GET /houses/{houseId}/control-policies**
Response: danh sách policy phiên bản.

**POST /houses/{houseId}/control-policies** & **PUT /houses/{houseId}/control-policies/{policyId}**
Request: `{ name, config, safetyBounds, active? }`. Response: policy đã tạo/cập nhật phiên bản.

**GET /houses/{houseId}/recommendations**
Response: danh sách khuyến nghị/quyết định `AI_ASSISTED` của chuồng.

**POST /devices/{deviceId}/commands**
Request: `{ commandType, desiredState, sourceMode, idempotencyKey, actorId? }`.
Response: `{ commandId, status, issuedAt }`.

**GET /devices/{deviceId}/commands**
Response: lịch sử lệnh.

**POST /recommendations/{recommendationId}/accept**
Response: lệnh điều khiển đã sinh từ recommendation (nếu chấp nhận).

**POST /recommendations/{recommendationId}/reject**
Response: recommendation đã bị từ chối, không sinh lệnh.

### Knowledge
| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/knowledge-articles` | Curated husbandry/disease reference articles |
| GET | `/knowledge-articles/{idOrSlug}` | Article detail |
| PATCH | `/knowledge-articles/{articleId}` | Update/publish article |

### Reporting

**GET /dashboard/summary**
Response: `{ farms[], houses[], openAlerts[], latestSensors[], latestAI[] }`.

**GET /reports/flocks/{flockId}**
Response: timeline flock, care records, events.

**GET /reports/houses/{houseId}/environment**
Response: biến thiên nhiệt độ, độ ẩm theo khoảng thời gian.

**GET /reports/control-history**
Response: lịch sử lệnh và quyết định điều khiển.

### Simulation Clock (`DEC-011`)

**GET /simulation/clock** (public read để Web/Desktop/Android và IoT Simulator cùng đồng bộ mốc thời gian)
Response data:
```json
{
  "mode": "REALTIME | SIMULATED",
  "simulated": false,
  "sourceType": "REAL_OBSERVATION | SIMULATED",
  "currentTime": "2026-12-21T10:00:00Z",
  "simulationDate": "2026-12-21",
  "realTime": "2026-12-21T10:00:00Z",
  "speedMultiplier": 1.0,
  "offsetSeconds": 0,
  "updatedBy": "uuid?",
  "updatedAt": "2026-12-21T10:00:00Z?"
}
```

**PUT /simulation/clock** (`ADMIN` / `FARM_MANAGER`)
Request:
```json
{
  "mode": "REALTIME | SIMULATED",
  "simulatedAt": "2027-01-05T12:00:00Z (optional)",
  "simulationDate": "2027-01-05 (optional)",
  "advanceDays": 7,
  "advanceMinutes": 0,
  "speedMultiplier": 1.0
}
```
Response data: `SimulationClockResponse`. Khi `mode = SIMULATED`, tuổi đàn gà (`ageInDays`, `developmentStage`) tính theo `simulationDate`, kiểm tra freshness telemetry đối chiếu với `currentTime`, và mọi bản ghi sinh ra trong chế độ mô phỏng đều tự động gắn `sourceType = SIMULATED` kèm bản ghi `SIMULATION_CLOCK_UPDATED` trong `audit_logs`.