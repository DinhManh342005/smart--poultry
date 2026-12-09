# 03 — Decision Status

Chỉ project owner được chuyển DEC sang APPROVED (`OPEN_DECISIONS.md` §4). Agent không tự suy ra trạng thái từ ADR.

## ADR đã ghi Accepted nhưng DEC tương ứng vẫn OPEN

| ADR | DEC | Việc cần owner |
|---|---|---|
| ADR-001 UUID v7 | DEC-001 | Xác nhận, rồi đồng bộ DEC |
| ADR-003 Flyway | DEC-003 | Xác nhận, rồi đồng bộ DEC |
| ADR-013 center point | DEC-013 | Xác nhận, rồi đồng bộ DEC |
| ADR-014 forecast params | DEC-014 | Xác nhận, rồi đồng bộ DEC |
| ADR-018 alert severity | DEC-018 | Xác nhận, rồi đồng bộ DEC (ADR chốt 3 mức severity; DEC-018 nói về enum lifecycle) |

Cho đến khi owner xác nhận, agent coi ADR là "đề xuất đã có tài liệu", không phải quyết định đã duyệt.

## Sai lệch giữa tài liệu và code (ngày 2026-12-08)

| Sai lệch | Bằng chứng |
|---|---|
| `V1` đã chuyển sang MySQL 8.4 (`CHAR(36)`, `DATETIME(3)`, `JSON`) | Đã đồng bộ với `compose.yaml` và `application.yml` (2026-12-09) |
| Flyway đã cấu hình trong `pom.xml` / `application.yml` | Đã kiểm chứng áp dụng đủ 29 bảng qua `@SpringBootTest` (H2 MySQL mode) |
| Số bảng trong `TEAM_HANDOFF.md` | đã sửa thành 29, khớp migration |
| Backend không có readiness | chỉ có `GET /api/v1/health` |
| Healthcheck compose của AI không bắt trạng thái degraded | `/health` luôn 200 |
| `recommender.py` chứa hằng số 18°C và 32°C | cần chuyển sang cấu hình theo DEC-016 |

Các mục này chờ quyết định của owner; agent không tự sửa (nhóm B).

## Quyết định còn OPEN ảnh hưởng trực tiếp đến code

DEC-002, 005, 006, 007, 009, 010, 011, 012, 015, 016, 017, 019, 020. Đọc `OPEN_DECISIONS.md` trước khi làm module liên quan.
