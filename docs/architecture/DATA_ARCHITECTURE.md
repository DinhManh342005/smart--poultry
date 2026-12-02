# DOC-06 — Database Design

## 1. Principles

- MySQL is the system-of-record for business data.
- Use migrations; do not rely on Hibernate auto-create in shared environments.
- Use stable primary keys; UUID/ULID vs numeric ID is `TBD` and must be selected once.
- Store timestamps consistently in UTC; define business timezone for date-based flock simulation.
- Keep media files/model artifacts outside relational DB; store metadata and storage key.
- Keep data provenance and audit history.
- Avoid hard delete for historical farm/flock/device records unless retention policy explicitly permits it.

## 2. Entity catalogue

| Domain | Entity/table proposal | Purpose |
|---|---|---|
| Identity | users | Account |
| Identity | roles | Role definitions |
| Identity | user_roles | User-role mapping |
| Identity | user_house_assignments | Staff scope, if used |
| Farm | farms | Farm metadata |
| Farm | houses | House metadata |
| Flock | flocks | Flock lifecycle |
| Flock | flock_daily_records | Daily flock metrics |
| Flock | flock_events | Mortality, culling, transfer, close |
| Care | feed_types | Feed catalogue |
| Care | feed_records | Daily feed records |
| Care | water_records | Daily water records |
| Care | care_schedules | Planned care |
| Care | care_records | Completed care |
| Care | vaccination_records | Vaccination history |
| Care | medication_records | User-entered veterinary product usage |
| IoT | devices | Device registry |
| IoT | sensor_readings | Time-series readings |
| IoT | device_states | Latest/observed state |
| IoT | device_commands | Commands and outcomes |
| IoT | control_modes | Mode/policy state |
| IoT | control_policies | Versioned control policy |
| Media | media_assets | Image/video metadata |
| AI | ai_analysis_jobs | Asynchronous analysis jobs |
| AI | ai_analysis_results | Vision/analysis outputs |
| AI | ai_predictions | Forecast/anomaly/risk outputs |
| Alert | alerts | Alert records |
| Alert | alert_actions | Acknowledgement/resolution history |
| Knowledge | knowledge_articles | Curated guidance |
| Knowledge | knowledge_sources | Sources and revision metadata |
| Audit | audit_logs | Sensitive actions |

## 3. Core relationships

```mermaid
erDiagram
  FARM ||--o{ HOUSE : contains
  HOUSE ||--o{ FLOCK : hosts
  HOUSE ||--o{ DEVICE : has
  FLOCK ||--o{ FLOCK_DAILY_RECORD : records
  FLOCK ||--o{ FLOCK_EVENT : events
  FLOCK ||--o{ FEED_RECORD : consumes
  FLOCK ||--o{ WATER_RECORD : consumes
  FLOCK ||--o{ CARE_RECORD : receives
  HOUSE ||--o{ SENSOR_READING : measures
  DEVICE ||--o{ SENSOR_READING : emits
  DEVICE ||--o{ DEVICE_COMMAND : receives
  HOUSE ||--o{ ALERT : generates
  MEDIA_ASSET ||--o{ AI_ANALYSIS_JOB : analyzed_by
  AI_ANALYSIS_JOB ||--o{ AI_ANALYSIS_RESULT : produces
  HOUSE ||--o{ CONTROL_POLICY : configured_by
```

## 4. Core table fields — initial proposal

### farms
- id (PK)
- code (unique)
- name
- address/description (optional)
- status
- created_at, updated_at
- created_by, updated_by

### houses
- id (PK)
- farm_id (FK)
- code (unique within farm)
- name
- capacity
- status
- created_at, updated_at

### flocks
- id (PK)
- house_id (FK)
- code (unique)
- breed/type (text or reference table; decision pending)
- start_date
- initial_count
- status (PLANNED, ACTIVE, COMPLETED, CANCELLED)
- source_type / simulation flag
- created_at, updated_at

### flock_daily_records
- id (PK)
- flock_id (FK)
- record_date
- current_count
- average_weight
- feed_amount
- water_amount
- source_type
- notes
- unique constraint: flock_id + record_date (unless multiple shifts are required)

### flock_events
- id (PK)
- flock_id (FK)
- event_type (MORTALITY, CULLING, TRANSFER, CORRECTION, CLOSE, ...)
- quantity
- occurred_at
- reason/notes
- recorded_by
- source_type

### devices
- id (PK)
- house_id (FK)
- device_code (unique)
- device_type
- status
- protocol
- last_seen_at
- source_type
- configuration_json

### sensor_readings
- id (PK)
- device_id (FK)
- house_id (FK)
- metric
- value
- unit
- measured_at
- received_at
- quality_status
- source_type
- message_id
- unique constraint: device_id + message_id + metric (or equivalent idempotency key)

### media_assets
- id (PK)
- house_id (nullable FK)
- flock_id (nullable FK)
- file_name_original
- storage_key
- media_type
- file_size
- duration_ms (video)
- source_type (PUBLIC_DATASET, USER_UPLOAD, SIMULATED)
- source_dataset
- source_age_day (nullable)
- simulated_age_day (nullable)
- is_same_flock_verified (nullable)
- uploaded_by
- created_at

### ai_analysis_jobs
- id (PK)
- media_asset_id (FK)
- task_type
- status
- requested_by
- model_name
- model_version
- parameters_json
- started_at, completed_at
- error_code, error_message

### ai_analysis_results
- id (PK)
- job_id (FK)
- result_schema_version
- result_json
- artifact_storage_key
- created_at

### ai_predictions
- id (PK)
- house_id (FK)
- flock_id (nullable FK)
- prediction_type
- target_metric
- generated_at
- target_time
- horizon_seconds
- model_name
- model_version
- input_window_start/end
- value_json
- evidence_json
- source_type (AI_INFERENCE)

### alerts
- id (PK)
- house_id (FK)
- flock_id (nullable FK)
- alert_type
- severity
- status
- deduplication_key
- title
- evidence_json
- source_type
- triggered_at
- resolved_at

### device_commands
- id (PK)
- device_id (FK)
- command_type
- desired_state_json
- source_mode
- requested_by (nullable for system)
- decision_id
- idempotency_key
- status
- issued_at
- acknowledged_at
- completed_at
- failure_reason

## 5. Cross-cutting columns

Where appropriate:
- `created_at`, `updated_at`
- `created_by`, `updated_by`
- `deleted_at` for soft-delete only when business rules require it
- `source_type`
- `version` for optimistic locking on mutable configuration

Do not add audit columns mechanically to high-volume append-only telemetry if it creates unnecessary write cost; define retention and indexing separately.

## 6. Indexing guidance

Initial indexes:
- FK columns.
- unique business codes.
- `(house_id, measured_at)` for sensor history.
- `(device_id, measured_at)` for device history.
- `(flock_id, record_date)` for flock timeline.
- `(status, created_at)` for jobs.
- `(house_id, triggered_at, status)` for alerts.

High-volume sensor retention/partitioning is `TBD` pending volume estimate.

## 7. Schema decisions still open

- Primary key strategy.
- Whether one flock can move between houses.
- Whether a house may host more than one active flock.
- Multiple daily records vs one daily aggregate.
- Numeric precision and unit normalization for each sensor.
- Retention policy for raw telemetry and AI artifacts.
- Exact enum values and whether lookup tables are preferred.
- Migration tool.

## Chi tiết bổ sung — Khóa ERD, schema, khóa ngoài và migration

### Chiến lược khóa

| Loại | Quy tắc | Ví dụ |
|---|---|---|
| Khóa chính (PK) | Đề xuất UUID/ULID (DEC-001 chưa khóa). Trường tên `id`, kiểu CHAR(36) hoặc BIGINT UNSIGNED. Một bảng chỉ có 1 PK. | `id` CHAR(36) PRIMARY KEY |
| Khóa duy nhất (UK) | Mã nghiệp vụ dùng để idempotency và tra cứu: `code`, `device_code`, `messageId`. Thêm UNIQUE constraint. | `device_code` UNIQUE |
| Khóa ngoài (FK) | Tên theo quy tắc `<tabela_tham_chieu>_id`, kiểu giống PK của bảng tham chiếu. | `house_id` FK → houses(id) |
| Hành vi xóa | `ON DELETE RESTRICT` cho dữ liệu lịch sử (farm, house, flock); `ON DELETE SET NULL` cho gán tùy chọn (house_id nullable). | |
| Không dùng | Hibernate auto-create/drop trong môi trường chung; phải dùng migration versioned. | |

### Bảng schema chi tiết

#### farms
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| code | VARCHAR(50) | NO | UK, mã trang trại |
| name | VARCHAR(200) | NO | Tên trang trại |
| address | TEXT | YES | Địa chỉ/mô tả |
| status | VARCHAR(20) | NO | ACTIVE/INACTIVE |
| created_at | TIMESTAMP | NO | UTC |
| updated_at | TIMESTAMP | NO | UTC |
| created_by | VARCHAR(100) | YES | |
| updated_by | VARCHAR(100) | YES | |

#### houses
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| farm_id | CHAR(36) | NO | FK → farms(id) |
| code | VARCHAR(50) | NO | UK trong phạm vi farm |
| name | VARCHAR(200) | NO | Tên chuồng |
| capacity | INT | NO | Sức chứa |
| status | VARCHAR(20) | NO | ACTIVE/INACTIVE |
| created_at | TIMESTAMP | NO | UTC |
| updated_at | TIMESTAMP | NO | UTC |

#### flocks
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| house_id | CHAR(36) | NO | FK → houses(id) |
| code | VARCHAR(50) | NO | UK |
| breed_type | VARCHAR(100) | YES | Loài/giống (DEC-009) |
| start_date | DATE | NO | Ngày bắt đầu |
| initial_count | INT | NO | Số lượng ban đầu |
| status | VARCHAR(20) | NO | PLANNED/ACTIVE/COMPLETED/CANCELLED |
| source_type | VARCHAR(20) | NO | SIMULATED/REAL_OBSERVATION |
| created_at | TIMESTAMP | NO | UTC |
| updated_at | TIMESTAMP | NO | UTC |

#### flock_daily_records
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| flock_id | CHAR(36) | NO | FK → flocks(id) |
| record_date | DATE | NO | |
| current_count | INT | NO | |
| average_weight | DECIMAL(6,2) | YES | |
| feed_amount | DECIMAL(10,2) | YES | |
| water_amount | DECIMAL(10,2) | YES | |
| source_type | VARCHAR(20) | NO | |
| notes | TEXT | YES | |
| UNIQUE(flock_id, record_date) | | | Trừ khi nhiều ca/ngày |

#### flock_events
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| flock_id | CHAR(36) | NO | FK → flocks(id) |
| event_type | VARCHAR(30) | NO | MORTALITY/CULLING/TRANSFER/CORRECTION/CLOSE |
| quantity | INT | NO | |
| occurred_at | TIMESTAMP | NO | UTC |
| reason | VARCHAR(200) | YES | |
| recorded_by | VARCHAR(100) | YES | |
| source_type | VARCHAR(20) | NO | |

#### devices
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| house_id | CHAR(36) | NO | FK → houses(id) |
| device_code | VARCHAR(50) | NO | UK |
| device_type | VARCHAR(20) | NO | SENSOR/ACTUATOR/GATEWAY |
| protocol | VARCHAR(20) | YES | HTTP/MQTT (DEC-006) |
| status | VARCHAR(20) | NO | ONLINE/STALE/OFFLINE/ERROR |
| last_seen_at | TIMESTAMP | YES | UTC |
| source_type | VARCHAR(20) | NO | SIMULATED/REAL_OBSERVATION |
| configuration_json | JSON | YES | |

#### sensor_readings
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| device_id | CHAR(36) | NO | FK → devices(id) |
| house_id | CHAR(36) | NO | FK → houses(id) |
| metric | VARCHAR(30) | NO | TEMPERATURE/HUMIDITY/AIR_QUALITY/GAS |
| value | DECIMAL(10,4) | NO | |
| unit | VARCHAR(20) | NO | Cel/%/index |
| measured_at | TIMESTAMP | NO | Thời điểm cảm biến đo |
| received_at | TIMESTAMP | NO | Thời điểm backend nhận |
| quality_status | VARCHAR(20) | NO | VALID/INVALID/STALE |
| source_type | VARCHAR(20) | NO | |
| message_id | VARCHAR(100) | YES | Idempotency key |
| UNIQUE(device_id, message_id, metric) | | | Tránh trùng telemetry |

#### media_assets
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| house_id | CHAR(36) | YES | FK → houses(id) |
| flock_id | CHAR(36) | YES | FK → flocks(id) |
| file_name_original | VARCHAR(255) | NO | |
| storage_key | VARCHAR(500) | NO | Key lưu object storage/file |
| media_type | VARCHAR(20) | NO | IMAGE/VIDEO |
| file_size | BIGINT | NO | |
| duration_ms | BIGINT | YES | Cho video |
| source_type | VARCHAR(30) | NO | PUBLIC_DATASET/USER_UPLOAD/SIMULATED |
| source_dataset | VARCHAR(200) | YES | |
| source_age_day | INT | YES | |
| simulated_age_day | INT | YES | |
| is_same_flock_verified | BOOLEAN | YES | |
| uploaded_by | VARCHAR(100) | YES | |
| created_at | TIMESTAMP | NO | UTC |

#### ai_analysis_jobs
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| media_asset_id | CHAR(36) | NO | FK → media_assets(id) |
| task_type | VARCHAR(30) | NO | DETECTION/ANOMALY/FORECAST/RISK |
| status | VARCHAR(20) | NO | QUEUED/RUNNING/SUCCEEDED/FAILED/CANCELLED |
| requested_by | VARCHAR(100) | YES | |
| model_name | VARCHAR(100) | YES | |
| model_version | VARCHAR(50) | YES | |
| parameters_json | JSON | YES | |
| started_at | TIMESTAMP | YES | |
| completed_at | TIMESTAMP | YES | |
| error_code | VARCHAR(50) | YES | |
| error_message | TEXT | YES | |

#### ai_analysis_results
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| job_id | CHAR(36) | NO | FK → ai_analysis_jobs(id) |
| result_schema_version | VARCHAR(20) | NO | |
| result_json | JSON | NO | |
| artifact_storage_key | VARCHAR(500) | YES | |
| created_at | TIMESTAMP | NO | UTC |

#### ai_predictions
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| house_id | CHAR(36) | NO | FK → houses(id) |
| flock_id | CHAR(36) | YES | FK → flocks(id) |
| prediction_type | VARCHAR(30) | NO | ANOMALY/FORECAST/RISK |
| target_metric | VARCHAR(30) | YES | |
| generated_at | TIMESTAMP | NO | UTC |
| target_time | TIMESTAMP | NO | UTC |
| horizon_seconds | INT | NO | |
| model_name | VARCHAR(100) | YES | |
| model_version | VARCHAR(50) | YES | |
| input_window_start | TIMESTAMP | YES | |
| input_window_end | TIMESTAMP | YES | |
| value_json | JSON | NO | |
| evidence_json | JSON | YES | |
| source_type | VARCHAR(20) | NO | AI_INFERENCE |

#### alerts
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| house_id | CHAR(36) | NO | FK → houses(id) |
| flock_id | CHAR(36) | YES | FK → flocks(id) |
| alert_type | VARCHAR(30) | NO | |
| severity | VARCHAR(10) | NO | INFO/WARNING/CRITICAL (DEC-018) |
| status | VARCHAR(20) | NO | OPEN/ACKNOWLEDGED/IN_PROGRESS/RESOLVED/DISMISSED |
| deduplication_key | VARCHAR(100) | YES | |
| title | VARCHAR(200) | NO | |
| evidence_json | JSON | NO | |
| source_type | VARCHAR(20) | NO | |
| triggered_at | TIMESTAMP | NO | UTC |
| resolved_at | TIMESTAMP | YES | |

#### device_commands
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| device_id | CHAR(36) | NO | FK → devices(id) |
| command_type | VARCHAR(30) | NO | |
| desired_state_json | JSON | NO | |
| source_mode | VARCHAR(20) | NO | MANUAL/AI_ASSISTED/AUTOMATIC |
| requested_by | VARCHAR(100) | YES | |
| decision_id | VARCHAR(100) | YES | |
| idempotency_key | VARCHAR(100) | YES | |
| status | VARCHAR(20) | NO | PENDING/ACKNOWLEDGED/COMPLETED/FAILED/UNKNOWN |
| issued_at | TIMESTAMP | NO | UTC |
| acknowledged_at | TIMESTAMP | YES | |
| completed_at | TIMESTAMP | YES | |
| failure_reason | TEXT | YES | |

#### audit_logs
| Cột | Kiểu | Null | Mô tả |
|---|---|---|---|
| id | CHAR(36) | NO | PK |
| actor | VARCHAR(100) | NO | User/system source |
| action | VARCHAR(100) | NO | |
| resource_type | VARCHAR(50) | NO | |
| resource_id | CHAR(36) | YES | |
| timestamp | TIMESTAMP | NO | UTC |
| before_json | JSON | YES | |
| after_json | JSON | YES | |
| correlation_id | VARCHAR(100) | YES | |
| outcome | VARCHAR(20) | NO | SUCCESS/FAILURE |

#### users / roles / user_roles / user_house_assignments
| Bảng | Cột chính | Mô tả |
|---|---|---|
| users | id(PK), username(UK), email(UK), password_hash, status, created_at, updated_at | Tài khoản |
| roles | id(PK), name(UK), description | Vai trò |
| user_roles | id(PK), user_id FK, role_id FK | Mapping user-role |
| user_house_assignments | id(PK), user_id FK, house_id FK | Phạm vi dữ liệu (DEC-020) |

### Index ban đầu

- Tất cả cột FK.
- Mã nghiệp vụ duy nhất: `farms(code)`, `houses(farm_id, code)`, `flocks(code)`, `devices(device_code)`.
- Lịch sử cảm biến: `(house_id, measured_at)`, `(device_id, measured_at)`.
- Lịch sử đàn: `(flock_id, record_date)`.
- Trạng thái job: `(status, created_at)`.
- Cảnh báo: `(house_id, triggered_at, status)`.
- Lệnh thiết bị: `(device_id, issued_at)`.

### Chiến lược migration

- Công cụ: đề xuất Flyway hoặc Liquibase (DEC-003 chưa khóa).
- Tên file migration: `V1__init_schema.sql`, `V2__add_flock_events.sql`, v.v.
- Không dùng Hibernate `hbm2ddl.auto=create/drop` trong môi trường chia sẻ.
- Buộc kiểm tra migration trên database sạch trước mỗi release.
- Định trước script rollback cho migration thay đổi cấu trúc quan trọng.
- Không thêm cột audit cơ vào bảng ghi append-only cao volumetric (sensor_readings) nếu gây chi phí ghi không cần thiết; định retention/index riêng.

### Quy tắc giữ liệu (DEC-019)

- Raw telemetry: retention theo khoảng thời gian đề xuất, partition theo tháng nếu volum cao.
- Media/model artifact: lưu ngoài DB, chỉ lưu metadata và storage key.
- Lịch sử farm/house/flock: không xóa cứng trừ khi retention policy cho phép; dùng soft-delete (`deleted_at`) khi cần.