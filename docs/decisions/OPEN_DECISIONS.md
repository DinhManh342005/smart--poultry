# DOC-11 — Open Decisions & Decision Log

## 1. How to use

Record unresolved decisions here. Do not silently treat proposals as approved. For each decision, state options, recommendation, impact and owner.

## 2. Open decisions

| ID | Decision | Current proposal | Why it matters | Status |
|---|---|---|---|---|
| DEC-001 | Primary key strategy | UUID v7 (`ADR-001`) | DB/API consistency | APPROVED |
| DEC-002 | Authentication token lifecycle | HS256 JWT stateless + `revoked_tokens` khi logout, auto-logout khi `401` trên Web; chưa mở `/auth/refresh` trong kỳ đồ án ([ADR-002](ADR-002-authentication.md)) | Security and client behavior | APPROVED |
| DEC-003 | Database migration tool | Flyway SQL migrations (`ADR-003`) | Schema lifecycle | APPROVED |
| DEC-004 | File storage | Backblaze B2 (S3-compatible) via `MediaStorage` abstraction + local fallback (`ADR-004`) | Media upload and 2-phase deployment | APPROVED |
| DEC-005 | AI job execution | In-process async worker (`AiExecutorConfig`) cho kỳ đồ án; mở rộng queue ngoài khi cần scale | Async reliability | APPROVED |
| DEC-006 | Device communication | HTTP polling (`POST /telemetry`, `GET /commands/pending`, `POST /ack`) cho kỳ đồ án | Simulator and future hardware | APPROVED |
| DEC-007 | Device authentication | Pre-shared per-device token trong header `X-Device-Token` (constant-time compare, [ADR-002](ADR-002-authentication.md)) | Prevent spoofed telemetry | APPROVED |
| DEC-008 | Sensor sampling interval | Cấu hình theo thiết bị/simulator (demo `10s`, chuẩn `60s` khớp `DEC-014`) | Forecasting and freshness | APPROVED |
| DEC-009 | Flock-house assignment | Tối đa 1 đàn `ACTIVE` trên mỗi chuồng tại một thời điểm | Data integrity and occupancy | APPROVED |
| DEC-010 | Flock daily records | 1 bản ghi tổng hợp/ngày cho mỗi đàn gà | Reporting and data model | APPROVED |
| DEC-011 | Simulation clock | Global demo simulation clock (`GET/PUT /api/v1/simulation/clock`, chế độ `REALTIME` / `SIMULATED`) để demo nhanh chu kỳ nuôi & đồng bộ simulator; mọi dữ liệu sinh ra gắn nhãn `SIMULATED` | Reproducible demo | APPROVED |
| DEC-012 | Model choice | `chicken_yolov11s_finetuned` (`smart-poultry-yolov11s-multibarn-v2`, `imgsz=960`, `conf=0.35`, `mAP@0.5=0.9537`; `DBSCAN eps=0.10, min_samples=4`) + `amazon/chronos-bolt-tiny` + statistical/RoC anomaly ensemble ([AI_EVALUATION_REPORT.md](../specifications/ai/AI_EVALUATION_REPORT.md)) | AI feasibility | APPROVED |
| DEC-013 | CV region overlap | Center-point assignment (`ADR-013`) | Region count consistency | APPROVED |
| DEC-014 | Forecast horizon | 10-min horizon, 1-min sampling, 60-min history (`ADR-014`) | Model input/output | APPROVED |
| DEC-015 | Automatic safe state | Chốt bảng Safe-State Matrix theo thiết bị tại [iot/README.md](../../iot/README.md) (`watchdog=90s`, `sensor-fault=3` chu kỳ, quạt giữ thông gió an toàn `50%`, đèn sưởi tắt khi quá nhiệt); mở chế độ `AUTOMATIC` trên Backend ở Phase 3 kèm kiểm tra policy, freshness (`GOOD` only) & hard bounds | Control safety | APPROVED |
| DEC-016 | Threshold source | Ưu tiên `threshold_config` theo chuồng từ Backend + fallback có version & nguồn trích dẫn chăn nuôi (`DEFAULT_FALLBACK_THRESHOLD_VERSION`/`SOURCE`) | Animal welfare and control | APPROVED |
| DEC-017 | Android/Desktop delivery | Đầy đủ 3 nền tảng giao diện: Web MVP (`apps/web`, đã hoàn tất Phase 2 & nâng cấp UX ở Phase 3), Desktop (`apps/desktop` — Electron bọc Web) và Android (`apps/android` — Kotlin/Compose) triển khai trong Phase 3 | Scope and workload | APPROVED |
| DEC-018 | Alert lifecycle enums | 3 severity levels (`ADR-018`) and lifecycle enums in [Backend Spec](../specifications/backend/BACKEND_SPECIFICATION.md) | API/UI consistency | APPROVED |
| DEC-019 | Data retention | Externalized retention (`90` ngày telemetry, `30` ngày media/AI artifact, dọn media `PENDING` quá hạn `60` phút) | Storage and performance | APPROVED |
| DEC-020 | User scope model | Role + `user_house_assignments`; `STAFF` chỉ thao tác dữ liệu chuồng được gán, lệnh điều khiển & đổi mode giới hạn cho `ADMIN`/`FARM_MANAGER` | Authorization model | APPROVED |

## 3. Decision record template

```markdown
### DEC-XXX — [Decision title]
- Status: OPEN / APPROVED / REJECTED / SUPERSEDED
- Date:
- Owner:
- Context:
- Options:
- Recommendation:
- Consequences:
- Affected documents:
- Approval:
```

## 4. Rules for closing a decision

A decision is `APPROVED` only when the project owner confirms it. After approval:
- Update this table.
- Update the affected specification.
- Add ADR if it changes architecture.
- Update API/database/test contracts where needed.