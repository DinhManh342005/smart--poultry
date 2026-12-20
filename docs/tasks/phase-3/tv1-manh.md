# Nhiệm vụ Phase 3 — TV1 (Mạnh)

- **Vai trò:** Thiết kế lại Web UI/UX toàn diện, Design System chung (Web + Desktop + Android) & Project Owner
- **Thư mục sở hữu chính:** `apps/web/`, `docs/decisions/`, `docs/tasks/phase-3/`
- **Nhánh Git đề xuất:**
  - `feature/phase3-web-ui-redesign`
- **Quyết định liên quan:** `DEC-011`, `DEC-015`, `DEC-017` (đã chốt đủ 20/20 `APPROVED` tại [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

---

## Chặng 1 — Design System chung & Nâng cấp nền tảng Web UI

### `P3-TV1-01` — Chốt Design System chung cho 3 nền tảng (Web, Desktop Electron, Android)
- [ ] Xác định bảng màu AgriTech hiện đại (Light/Dark nhất quán), hệ thống typography, spacing, bo góc, độ tương phản WCAG AA và chuẩn hiển thị trạng thái (`NORMAL` / `ATTENTION` / `CRITICAL` / `STALE` / `OFFLINE`).
- [ ] Ghi gọn chuẩn thiết kế chung để TV2 (`apps/desktop`) và TV3 (`apps/android`) dùng cùng 1 ngôn ngữ giao diện.
- **DoD:** Màu sắc, font chữ, badge trạng thái và bố cục thống nhất, dễ đọc, không rối mắt.

### `P3-TV1-02` — Nâng cấp Layout, Điều hướng & Trang Dashboard (`#/`)
- [ ] Làm mới Shell/Sidebar/Topbar gọn gàng, tối ưu không gian hiển thị (chạy mượt cả trên trình duyệt lẫn cửa sổ Desktop Electron).
- [ ] Nâng cấp Dashboard: thẻ KPI sắc nét, biểu đồ nhiệt/ẩm/NH₃ trực quan, hiển thị nhanh trạng thái chuồng & cảnh báo nóng, bổ sung thanh hiển thị/điều khiển `Simulation Clock` (`DEC-011`) khi Backend mở API.
- **DoD:** `eslint` 0 warnings, `vitest` pass 100%, `vite build` pass, kiểm tra trực tiếp trên Chrome không có lỗi console/layout.

---

## Chặng 2 — Nâng cấp các màn hình nghiệp vụ chính & Chế độ `AUTOMATIC`

### `P3-TV1-03` — Nâng cấp Giám sát IoT (`#/iot`), Điều khiển (`#/control`) & Cảnh báo (`#/alerts`)
- [ ] Làm đẹp thẻ cảm biến theo Zone, trực quan hóa ngưỡng an toàn và trạng thái thiết bị.
- [ ] Khi TV2 mở khóa `AUTOMATIC` (`DEC-015`), cập nhật giao diện chọn chế độ `AUTOMATIC` kèm hiển thị rõ chính sách an toàn (`control_policies`), ngưỡng giới hạn cứng và trạng thái Safe-State từ thiết bị.
- **DoD:** Chuyển đổi mượt giữa `MANUAL` / `AI_ASSISTED` / `AUTOMATIC`; phân quyền `STAFF` (read-only) vẫn được giữ chặt.

### `P3-TV1-04` — Nâng cấp Camera & AI Vision (`#/camera`), Đàn gà & Báo cáo
- [ ] Nâng cấp khung hiển thị ảnh/video nhận diện YOLO11s (`smart-poultry-yolov11s-multibarn-v2`), làm nổi bật khung bounding box, lưới 3-zone, cụm tụ đàn DBSCAN và bảng kết quả.
- [ ] Rà soát hoàn thiện UX các trang Trang trại, Đàn gà, Nhật ký chăm sóc, AI Insights, Báo cáo và Cài đặt; đảm bảo không phát sinh lỗi hồi quy trên toàn bộ 13 màn hình.
- **DoD:** Full Chrome E2E test (ADMIN + STAFF + 401 auto-logout) PASS 100%, 0 lỗi console/API.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
cd apps/web && npm run lint && NODE_OPTIONS="--no-experimental-webstorage" npm test && npm run build
bash scripts/check_standard.sh
```
