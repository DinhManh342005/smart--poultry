# 03 — Decision Status

Chỉ project owner được chuyển DEC sang APPROVED (`OPEN_DECISIONS.md` §4). Agent không tự suy ra trạng thái từ ADR.

## Các DEC đã được Project Owner chốt `APPROVED` (20/20 — cập nhật 2026-12-21)

| ADR / Tài liệu | DEC | Trạng thái |
|---|---|---|
| ADR-001 UUID v7 | DEC-001 | APPROVED |
| ADR-002 Auth & Device Token | DEC-002, DEC-007 | APPROVED (2026-12-20) |
| ADR-003 Flyway | DEC-003 | APPROVED |
| ADR-004 Backblaze B2 / MediaStorage | DEC-004 | APPROVED |
| AI async worker & HTTP IoT & Flock rules | DEC-005, DEC-006, DEC-008, DEC-009, DEC-010 | APPROVED (2026-12-20) |
| Simulation Clock (Phase 3) | DEC-011 | APPROVED (2026-12-21) |
| AI_EVALUATION_REPORT.md (Fine-tuned YOLO11s v2 + Chronos) | DEC-012 | APPROVED (2026-12-21) |
| ADR-013 center point | DEC-013 | APPROVED |
| ADR-014 forecast params | DEC-014 | APPROVED |
| Safe-State Matrix (`iot/README.md`) & Automatic Mode (Phase 3) | DEC-015 | APPROVED (2026-12-21) |
| Husbandry thresholds, Multi-platform Web+Desktop+Android, Retention, House Scope | DEC-016, DEC-017, DEC-019, DEC-020 | APPROVED (2026-12-21) |
| ADR-018 alert severity | DEC-018 | APPROVED |

Mọi ADR mới chưa được owner xác nhận vẫn được coi là "đề xuất đã có tài liệu", không phải quyết định đã duyệt.

## Sai lệch giữa tài liệu và code (ngày 2026-12-08)

| Sai lệch | Bằng chứng |
|---|---|
| `V1` đã chuyển sang MySQL 8.4 (`CHAR(36)`, `DATETIME(3)`, `JSON`) | Đã đồng bộ với `compose.yaml` và `application.yml` (2026-12-09) |
| Flyway đã cấu hình trong `pom.xml` / `application.yml` | Đã kiểm chứng áp dụng đủ 29 bảng qua `@SpringBootTest` (H2 MySQL mode) |
| Số bảng trong `TEAM_HANDOFF.md` | đã sửa thành 29, khớp migration |
| Backend readiness (`/api/v1/health/ready`) | Đã bổ sung kiểm tra kết nối DB (`SELECT 1`, trả `200`/`503`) trong PR #12 và kiểm chứng qua `HealthReadinessIntegrationTests` (2026-12-19) |
| Healthcheck compose của AI | Đã chuyển sang `/internal/v1/health/ready` (trả `503` khi `DEGRADED`/thiếu weights), kiểm chứng qua `test_readiness_returns_503_when_model_is_degraded` (2026-12-20) |
| Ngưỡng fallback trong `recommender.py` | Đã gỡ toàn bộ hằng số nội tuyến và gắn version + nguồn trích dẫn chăn nuôi (`DEFAULT_FALLBACK_THRESHOLD_VERSION`/`SOURCE`), ưu tiên `threshold_config` theo chuồng (`DEC-016`, 2026-12-20) |

Các mục này chờ quyết định của owner; agent không tự sửa (nhóm B).

## Quyết định còn OPEN ảnh hưởng trực tiếp đến code (0/20)

Toàn bộ **20/20 quyết định (`DEC-001` → `DEC-020`)** đã được Project Owner chốt `APPROVED`. Lưu ý khi triển khai `DEC-015` (chế độ `AUTOMATIC` ở Phase 3): vẫn phải giữ đầy đủ safety checks (freshness `GOOD` only, policy active, hard bounds, audit log) theo [01_DOMAIN_SAFETY_RULES.md](01_DOMAIN_SAFETY_RULES.md).
