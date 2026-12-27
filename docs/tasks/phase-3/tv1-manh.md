# Nhiệm vụ Phase 3 — TV1 (Mạnh)

- **Vai trò:** Thiết kế lại Web UI/UX toàn diện, Design System chung (Web + Desktop + Android) & Project Owner
- **Thư mục sở hữu chính:** `apps/web/`, `docs/decisions/`, `docs/tasks/phase-3/`
- **Quyết định liên quan:** `DEC-011`, `DEC-015`, `DEC-017` (đã chốt đủ 20/20 `APPROVED` tại [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

---

## Chặng 1 — Design System chung & Nâng cấp nền tảng Web UI

### `P3-TV1-01` — Chốt Design System chung cho 3 nền tảng (Web, Desktop Electron, Android)
- [x] Xác định chuẩn **Clean AgriTech Glassmorphism** (Light Daylight Glass + Dark Nocturne Glass), hệ thống typography, spacing, bo góc `rounded-2xl`, độ tương phản WCAG AA và bảng màu trạng thái (`NORMAL` / `ATTENTION` / `CRITICAL` / `STALE` / `OFFLINE`).
- [x] Tạo workspace skill [`.agents/skills/smart-poultry-glass-ui/SKILL.md`](../../../.agents/skills/smart-poultry-glass-ui/SKILL.md) và đồng bộ quy tắc trong `AGENTS.md` để TV2 (`apps/desktop`) và TV3 (`apps/android`) giữ chung ngôn ngữ giao diện với `apps/web/`.

### `P3-TV1-02` — Nâng cấp Layout, Điều hướng & Trang Dashboard (`#/`)
- [x] Làm mới Shell/Sidebar/Topbar dạng kính mờ gọn gàng, tối ưu thao tác 1 chạm + tìm kiếm nhanh (`Ctrl+K`).
- [x] Thiết kế lại Dashboard theo bố cục 4 tầng trực quan: 4 thẻ KPI gradient nổi bật, biểu đồ môi trường 24h + đồng hồ rủi ro AI, sơ đồ trang trại + cảnh báo gần đây, tiến độ lứa nuôi 42 ngày + đề xuất AI, kèm silent auto-refresh (PR #23).

---

## Chặng 2 — Màn hình nghiệp vụ chính & Chế độ `AUTOMATIC`

### `P3-TV1-03` — Nâng cấp Giám sát IoT (`#/iot`), Điều khiển (`#/control`) & Cảnh báo (`#/alerts`)
- [x] Nâng cấp thẻ cảm biến theo Zone với icon ngữ nghĩa và thước ngưỡng an toàn; bổ sung tổng hợp vi khí hậu đa vùng (PR #23).
- [x] Mở khóa giao diện chế độ **`AUTOMATIC` (`DEC-015`)** trên trang Điều khiển, hỗ trợ điều khiển Quạt (`FAN`) và Đèn sưởi (`HEATER`) từ `GATEWAY`, giữ chặt phân quyền read-only cho `STAFF` (PR #20, #22).

### `P3-TV1-04` — Rà soát toàn bộ màn hình, dọn tài liệu & chốt bàn giao
- [x] Đồng bộ phong cách Glassmorphism cho Camera & AI Vision, Trang trại & Chuồng, Đàn gà, Nhật ký chăm sóc, AI Insights, Báo cáo và Cài đặt.
- [x] Dọn dẹp tài liệu dư thừa, đồng bộ `README.md`, `TEAM_HANDOFF.md`, `docs/` và xác minh toàn bộ quality gates (`eslint` 0 warnings, `vitest` 81/81, `vite build`, `check_standard.sh`).

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
cd apps/web && npm run lint && NODE_OPTIONS="--no-experimental-webstorage" npm test && npm run build
bash scripts/check_standard.sh
```
