# 03 — Decision Status

Chỉ project owner được chuyển DEC sang APPROVED (`OPEN_DECISIONS.md` §4). Agent không tự suy ra trạng thái từ ADR.

## ADR đã ghi Accepted và đã đồng bộ DEC sang APPROVED (ngày 2026-12-15)

| ADR | DEC | Trạng thái |
|---|---|---|
| ADR-001 UUID v7 | DEC-001 | APPROVED |
| ADR-003 Flyway | DEC-003 | APPROVED |
| ADR-004 Backblaze B2 / MediaStorage | DEC-004 | APPROVED |
| ADR-013 center point | DEC-013 | APPROVED |
| ADR-014 forecast params | DEC-014 | APPROVED |
| ADR-018 alert severity | DEC-018 | APPROVED |

Mọi ADR mới chưa được owner xác nhận vẫn được coi là "đề xuất đã có tài liệu", không phải quyết định đã duyệt.

## Sai lệch giữa tài liệu và code (ngày 2026-12-08)

| Sai lệch | Bằng chứng |
|---|---|
| `V1` đã chuyển sang MySQL 8.4 (`CHAR(36)`, `DATETIME(3)`, `JSON`) | Đã đồng bộ với `compose.yaml` và `application.yml` (2026-12-09) |
| Flyway đã cấu hình trong `pom.xml` / `application.yml` | Đã kiểm chứng áp dụng đủ 29 bảng qua `@SpringBootTest` (H2 MySQL mode) |
| Số bảng trong `TEAM_HANDOFF.md` | đã sửa thành 29, khớp migration |
| Backend readiness (`/api/v1/health/ready`) | Đã bổ sung kiểm tra kết nối DB (`SELECT 1`, trả `200`/`503`) trong PR #12 và kiểm chứng qua `HealthReadinessIntegrationTests` (2026-12-19) |
| Healthcheck compose của AI không bắt trạng thái degraded | `/health` luôn 200 |
| `recommender.py` chứa hằng số 18°C và 32°C | cần chuyển sang cấu hình theo DEC-016 |

Các mục này chờ quyết định của owner; agent không tự sửa (nhóm B).

## Quyết định còn OPEN ảnh hưởng trực tiếp đến code

DEC-002, 005, 006, 007, 009, 010, 011, 012, 015, 016, 017, 019, 020. Đọc `OPEN_DECISIONS.md` trước khi làm module liên quan.
