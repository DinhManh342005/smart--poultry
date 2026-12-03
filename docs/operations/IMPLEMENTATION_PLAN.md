# Kế hoạch triển khai (Implementation Plan)

## 1. Mục đích

Phân rã công việc thành task nhỏ, nêu dependency và acceptance criteria để giao cho agent thực hiện. Bổ sung cho [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) (DOC-10). Mỗi task phải có task ID, requirement IDs, in-scope/out-of-scope, expected behavior, API/DB impact, tests, dependencies/blockers.

## 2. Nguyên tắc giao task

- Mỗi task chỉ làm một thay đổi nhất quán (smallest coherent change).
- Không trộn refactor lớn với feature trừ khi yêu cầu rõ ràng.
- Trước khi code: đọc [`README.md`](../README.md), [`00_PROJECT_GUIDE.md`](../00_PROJECT_GUIDE.md), [`01_SRS_REQUIREMENTS.md`](../01_SRS_REQUIREMENTS.md), spec liên quan, [`DATA_ARCHITECTURE.md`](../architecture/DATA_ARCHITECTURE.md), [`API_CONTRACT.md`](../contracts/api/API_CONTRACT.md), source code và tests hiện có.
- Sau khi code: chạy test, cập nhật docs/contract nếu thay đổi hợp đồng, báo cáo hoàn thành theo mẫu trong DOC-10.
- Không tự thay đổi kiến trúc, authentication, DB strategy, API contracts hoặc automatic-control safety mà không hỏi.

## 3. Giai đoạn 0 — Repository foundation

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-INFRA-001 | Khởi tạo repo, cấu trúc thư mục docs, services, apps, iot, infra, data, scripts | - | - | Cấu trúc thư mục khớp manifest, README đọc được |
| TASK-INFRA-002 | Pin runtime/tool versions (Java, Python, Node, MySQL, Docker) | NFR-008 | TASK-INFRA-001 | Các file version được liệt kê, build local chạy được |
| TASK-INFRA-003 | Cấu hình môi trường và secrets handling (.env example, không commit .env) | NFR-009 | TASK-INFRA-001 | `.env.example` tồn tại, `.env` trong `.gitignore` |
| TASK-INFRA-004 | Thêm lệnh lint/format/build/test vào Makefile | NFR-008 | TASK-INFRA-002 | `make` có các mục tiêu chuẩn, chạy thành công |

## 4. Giai đoạn 1 — Backend foundation

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-BE-001 | Spring Boot skeleton, cấu hình common response/error handling | NFR-001, NFR-009 | TASK-INFRA-004 | Ứng dụng khởi động, response envelope chuẩn, error handling tập trung |
| TASK-BE-002 | MySQL và migration (Flyway/Liquibase), baseline schema | NFR-002, DEC-003 | TASK-BE-001 | Migration chạy trên DB sạch, schema khớp `DATA_ARCHITECTURE.md` |
| TASK-BE-003 | Identity module: user, role, login/logout, JWT | REQ-AUTH-001…007, NFR-001 | TASK-BE-002 | Login/logout thành công, password hash, JWT được phát hành |
| TASK-BE-004 | Authorization: role + resource scope (house assignment) | REQ-AUTH-004, DEC-020 | TASK-BE-003 | Endpoint kiểm tra quyền tài nguyên cụ thể, không chỉ role |

## 5. Giai đoạn 2 — Core farm domain

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-BE-005 | Module Farm/House: create/update/deactivate, sức chứa | REQ-FARM-001, REQ-HOUSE-001…005 | TASK-BE-004 | CRUD farm/house chạy, validation mã duy nhất |
| TASK-BE-006 | Module Flock: tạo flock, tính tuổi, bản ghi hằng ngày, sự kiện, đóng flock | REQ-FLOCK-001…007, BR-FLOCK-001 | TASK-BE-005 | Tuổi đàn tính đúng, unique constraint flock_id+record_date |
| TASK-BE-007 | Module Care: feed, water, schedules, records | REQ-FEED-001, REQ-WATER-001, REQ-CARE-001…003 | TASK-BE-006 | Ghi nhận feed/water/care theo ngày, không cho AI tạo đơn thuốc |

## 6. Giai đoạn 3 — IoT ingestion

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-IOT-001 | Device registry: đăng ký thiết bị, metadata | REQ-IOT-006 | TASK-BE-005 | Thiết bị được đăng ký, trạng thái ONLINE/STALE/OFFLINE |
| TASK-IOT-002 | Telemetry ingestion API, validate, deduplication | REQ-IOT-001…005, BR-DATA-001 | TASK-IOT-001 | Telemetry hợp lệ được lưu, duplicate messageId không đếm hai lần |
| TASK-IOT-003 | Latest state, history, freshness/stale detection | REQ-IOT-004, REQ-IOT-005 | TASK-IOT-002 | Giá trị mới nhất hiển thị, stale được đánh dấu, không dùng cho điều khiển |
| TASK-IOT-004 | Simulator: các kịch bản (normal, rise, disconnect, invalid, out-of-order) | REQ-IOT-006 | TASK-IOT-002 | Mỗi kịch bản có scenario ID, có thể tái lập |

## 7. Giai đoạn 4 — Control foundation

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-CTRL-001 | Device adapter, manual control | REQ-CTRL-001, REQ-CTRL-004 | TASK-IOT-003 | Lệnh manual thay đổi trạng thái thiết bị mô phỏng, được log |
| TASK-CTRL-002 | AI-assisted: recommendation accept/reject | REQ-CTRL-002, BR-CTRL-001 | TASK-CTRL-001 | Reject recommendation → không sinh lệnh actuator |
| TASK-CTRL-003 | Automatic mode: policy engine, safety validation | REQ-CTRL-003, REQ-CTRL-005, BR-CTRL-002 | TASK-CTRL-002 | Thỏa điều kiện policy + sensor fresh → sinh lệnh; stale/invalid → chặn |
| TASK-CTRL-004 | Command status, feedback, override, audit | REQ-CTRL-006…008 | TASK-CTRL-003 | Override được audit, trạng thái lệnh được xác minh, timeout tạo cảnh báo |

## 8. Giai đoạn 5 — AI Service

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-AI-001 | Dataset inventory và license review | REQ-CAM-001, BR-DATA-002 | - | Danh sách dataset, license, source metadata |
| TASK-AI-002 | Vision inference baseline (detection, bounding boxes) | REQ-AI-CV-001…005 | TASK-AI-001 | Trả boxes, confidence, count/frame, không trả uniqueIndividualsEstimate |
| TASK-AI-003 | Video job pipeline (async) | REQ-CAM-002, NFR-006 | TASK-AI-002 | Job QUEUED→RUNNING→SUCCEEDED/FAILED, không giữ HTTP mở |
| TASK-AI-004 | Anomaly và forecasting baselines | REQ-AI-DATA-001…003 | TASK-IOT-003 | Trả anomaly score, forecast, so sánh baseline MAE/RMSE |
| TASK-AI-005 | Evaluation script, split definition, metrics, known failures | NFR-004 | TASK-AI-004 | Có script đánh giá, metrics đã báo, known failures đã ghi |

## 9. Giai đoạn 6 — Web MVP

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-FE-001 | Auth và navigation | REQ-AUTH-001…006 | TASK-BE-003 | Đăng nhập/đăng xuất, menu theo role |
| TASK-FE-002 | Farm/House/Flock UI | REQ-FARM-001, REQ-FLOCK-001…006 | TASK-FE-001 | Tạo/xem farm, house, flock |
| TASK-FE-003 | Dashboard và IoT monitoring | REQ-IOT-004 | TASK-FE-002 | Hiển thị sensor, trạng thái kết nối, phân biệt data-quality vs cảnh báo |
| TASK-FE-004 | Camera & AI analysis jobs | REQ-CAM-001…002 | TASK-AI-003 | Upload media, tạo job, poll trạng thái, xem kết quả khi SUCCEEDED |
| TASK-FE-005 | Alerts và Device Control | REQ-ALERT-001…005, REQ-CTRL-001…008 | TASK-FE-003, TASK-CTRL-004 | Danh sách cảnh báo, điều khiển thiết bị, override, audit |

## 10. Giai đoạn 7 — Care, reporting, client expansion

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-FE-006 | Care schedules & records, knowledge | REQ-CARE-001…004 | TASK-FE-002 | Lịch chăm sóc, ghi nhận hoàn thành, disclaimer thú y |
| TASK-FE-007 | Reports: flock timeline, environment trend, control history | REQ-REPORT-001…002 | TASK-FE-005 | Báo cáo có thể tra cứu theo thời gian và đàn |
| TASK-FE-008 | Android/Desktop (sau khi Web/API ổn định) | DEC-017 | TASK-FE-007 | Chỉ triển khai khi được duyệt, không trùng business logic Web |

## 11. Giai đoạn 8 — Integration và release

| Task ID | Mục tiêu | Requirement IDs | Dependency | Acceptance criteria |
|---|---|---|---|---|
| TASK-INT-001 | End-to-end test: create flock → telemetry → alert → control → verify history | Tất cả REQ liên quan | TASK-FE-005, TASK-CTRL-004 | Luồng E2E chạy xong, pass tất cả acceptance |
| TASK-INT-002 | Performance và failure tests (AI down, DB down, sensor stale) | NFR-004, NFR-005 | TASK-INT-001 | Hành vi khi lỗi khớp `SYSTEM_ARCHITECTURE.md` section 7 |
| TASK-INT-003 | AI evaluation report, demo scripts, user/install docs | NFR-008 | TASK-AI-005 | Có báo cáo đánh giá, kịch bản demo tái lập được |
| TASK-REL-001 | Release gate: critical requirements có test pass, migration sạch, API documented | DOC-09 section 6 | TASK-INT-003 | Bản release candidate được chấp nhận |

## 12. Dependency tổng thể

```
Phase 0 → Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8
   ↑                                                     ↓
   └── AI Service (Phase 5) có thể bắt đầu song song sau Phase 0
```

Mỗi task trước khi giao agent phải điền mẫu:
```markdown
## TASK-XXX — [Title]
### Objective
### Requirement IDs
### Context documents
### In scope
### Out of scope
### Expected behavior
### API / DB impact
### Acceptance criteria
### Tests
### Risks / TBD
```
😊