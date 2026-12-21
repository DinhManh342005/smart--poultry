# Nhiệm vụ Phase 3 — TV2 (Đạt)

- **Vai trò:** Backend (`AUTOMATIC` Mode + `Simulation Clock`) & Ứng dụng Desktop (`apps/desktop/` — Electron)
- **Thư mục sở hữu chính:** `services/backend/`, `apps/desktop/`
- **Nhánh Git đề xuất:**
  - `feature/backend-automatic-and-sim-clock`
  - `feature/desktop-electron-app`
- **Quyết định liên quan:** `DEC-011`, `DEC-015`, `DEC-017` (xem [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

---

## Chặng 1 — Hoàn thiện Backend: Chế độ `AUTOMATIC` (`DEC-015`) & `Simulation Clock` (`DEC-011`)

### `P3-TV2-01` — Mở khóa & triển khai chế độ điều khiển `AUTOMATIC` an toàn (`DEC-015`) *(Đã merge PR #17)*
- [x] Căn cứ bảng Safe-State Matrix đã hoàn thiện tại [iot/README.md](../../../iot/README.md#L68-L79), mở khóa chuyển đổi sang chế độ `AUTOMATIC` trong `ControlService` (chỉ `ADMIN` và `FARM_MANAGER`, yêu cầu chuồng phải có `control_policy` hợp lệ đã bật).
- [x] Cài đặt rule engine tự động phát lệnh điều khiển khi nhận telemetry mới (hoặc đánh giá định kỳ) thỏa đủ **ràng buộc an toàn bắt buộc** ([01_DOMAIN_SAFETY_RULES.md](../../ai-standard/01_DOMAIN_SAFETY_RULES.md)):
  - Chỉ dùng dữ liệu cảm biến tươi (`qualityStatus == GOOD`, không dùng `BAD`/`STALE`).
  - Kiểm tra giới hạn an toàn cứng (`min/max` tốc độ quạt, cooldown chống bật/tắt liên tục, không vượt quá giới hạn policy).
  - Tự động ghi đầy đủ `control_decisions` và `audit_logs` cho mọi lệnh `AUTOMATIC`; tự chặn/hạ về cảnh báo nếu thiết bị mất kết nối hoặc cảm biến lỗi.
- [x] Cập nhật & bổ sung integration test (thay test khóa `422` cũ bằng test kiểm chứng: chưa có policy → `422`, có policy + cảm biến `GOOD` → phát lệnh an toàn + audit log, cảm biến `BAD`/`STALE` → chặn phát lệnh).
- **DoD:** `make backend-lint && make backend-test` pass 100%, không bỏ qua bất kỳ safety check nào.

### `P3-TV2-02` — Triển khai `Simulation Clock` (`DEC-011`) *(Đã merge PR #17)*
- [x] Bổ sung dịch vụ đồng hồ mô phỏng dùng chung (`GET /api/v1/simulation/clock`, `PUT /api/v1/simulation/clock` — chỉ `ADMIN`/`FARM_MANAGER`): hỗ trợ chế độ `REALTIME` hoặc `SIMULATED` (đặt ngày/giờ mô phỏng hoặc tua nhanh ngày tuổi đàn để demo chu kỳ 42 ngày & báo cáo tăng trưởng).
- [x] Đảm bảo mọi dữ liệu/sự kiện sinh ra trong chế độ mô phỏng vẫn gắn nhãn `SIMULATED` (không trộn lẫn thành dữ liệu trang trại thật).
- [x] Cập nhật hợp đồng endpoint mới vào [API_CONTRACT.md](../../contracts/api/API_CONTRACT.md) và bổ sung integration test.
- **DoD:** Có thể bật/tắt/tua thời gian mô phỏng qua API và kiểm chứng qua test tự động.

---

## Chặng 2 — Ứng dụng Desktop (`apps/desktop/` — Electron) (`DEC-017`)

### `P3-TV2-03` — Khởi tạo & đóng gói `apps/desktop/` bằng Electron *(Đã merge PR #18)*
- [x] **Bắt buộc bám chuẩn UI chung:** đọc [`.agents/skills/smart-poultry-glass-ui/SKILL.md`](../../../.agents/skills/smart-poultry-glass-ui/SKILL.md) để giữ nguyên phong cách Glassmorphism Light/Dark của `apps/web/`.
- [x] Tạo project Electron (`apps/desktop/`) bọc trực tiếp bản build của `apps/web/` (dùng chung toàn bộ giao diện Web UI).
- [x] Hỗ trợ cấu hình `API_BASE_URL` (mặc định `http://localhost:8080/api/v1`, có màn hình/menu đổi địa chỉ server khi demo trên máy khác).
- [x] Tích hợp tính năng đặc thù Desktop: biểu tượng khay hệ thống (System Tray), thông báo native (Desktop Notification) khi có cảnh báo `CRITICAL`, cửa sổ responsive tối thiểu `1200×760`, `contextIsolation: true` & `nodeIntegration: false`.
- [x] Viết hướng dẫn chạy dev & build gói cài đặt (Linux AppImage / Windows `.exe`) trong `apps/desktop/README.md` và thêm lệnh vào `Makefile`.
- **DoD:** Chạy được app Desktop kết nối Backend thật, đăng nhập `ADMIN`/`STAFF`, nhận cảnh báo & điều khiển thiết bị mượt không lỗi.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
make backend-format && make backend-lint && cd services/backend && ./mvnw -B clean test
cd apps/desktop && npm run lint && npm run build
bash scripts/check_standard.sh
```
