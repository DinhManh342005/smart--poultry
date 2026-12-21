# Nhiệm vụ Phase 3 — TV3 (Thiều)

- **Vai trò:** Ứng dụng Android (`apps/android/` — Kotlin) & Kiểm thử tích hợp E2E đa nền tảng
- **Thư mục sở hữu chính:** `apps/android/`, `iot/`, `docs/quality/`
- **Nhánh Git đề xuất:**
  - `feature/android-kotlin-app`
  - `feature/phase3-e2e-verification`
- **Quyết định liên quan:** `DEC-011`, `DEC-015`, `DEC-017` (xem [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

---

## Chặng 1 — Ứng dụng Android (`apps/android/` — Kotlin / Jetpack Compose) (`DEC-017`)

### `P3-TV3-01` — Khởi tạo project Android & Đăng nhập / Cấu hình Server *(Đã merge PR #16)*
- [x] **Bắt buộc bám chuẩn UI chung:** đọc [`.agents/skills/smart-poultry-glass-ui/SKILL.md`](../../../.agents/skills/smart-poultry-glass-ui/SKILL.md) và đối chiếu `apps/web/src/index.css` + `apps/web/src/api/labels.ts` để đồng bộ bảng màu Light/Dark Glassmorphism, `GlassCard` và nhãn tiếng Việt với Web.
- [x] Khởi tạo project Kotlin + Gradle + Jetpack Compose trong `apps/android/` (áp dụng chung bảng màu, typography và chuẩn badge trạng thái từ Design System của TV1).
- [x] Màn hình **Đăng nhập** gọi `POST /api/v1/auth/login`, lưu JWT an toàn, hỗ trợ chọn địa chỉ Backend (`http://10.0.2.2:8080/api/v1` cho Emulator hoặc URL Cloudflare Tunnel/LAN cho điện thoại thật) và tự đăng xuất khi nhận `401`.
- **DoD:** Build xanh bằng `./gradlew assembleDebug`, đăng nhập được cả `ADMIN`, `FARM_MANAGER`, `STAFF`.

### `P3-TV3-02` — Các màn hình giám sát & điều khiển chính trên Android *(Đã merge PR #16)*
- [x] **Dashboard & Danh sách Chuồng:** hiển thị danh sách chuồng (tôn trọng phân quyền `STAFF` theo chuồng được gán), nhiệt độ/độ ẩm/NH₃ mới nhất theo Zone và số cảnh báo đang mở.
- [x] **Giám sát IoT & Cảnh báo:** xem chi tiết cảm biến theo khu vực (`ZONE_A`, `ZONE_B`), danh sách cảnh báo kèm nút Xác nhận / Xử lý.
- [x] **Điều khiển thiết bị:** xem chế độ (`MANUAL` / `AI_ASSISTED` / `AUTOMATIC`), gửi lệnh bật/tắt quạt (`ADMIN`/`FARM_MANAGER`; ẩn/khóa với `STAFF`) và theo dõi trạng thái `ACKNOWLEDGED`.
- [x] **Camera & AI Vision:** xem ảnh chuồng đã upload và kết quả đếm gà YOLO / cụm tụ đàn gần nhất.
- **DoD:** Toàn bộ luồng chính hoạt động mượt trên Android Emulator (AVD) hoặc điện thoại thật kết nối Backend Docker.

---

## Chặng 2 — Đồng bộ `Simulation Clock` IoT & Nghiệm thu E2E Phase 3

### `P3-TV3-03` — Đồng bộ `Simulation Clock` (`DEC-011`) vào `iot/simulator/run_scenario.py`
- [x] Khi TV2 hoàn thiện API `GET /api/v1/simulation/clock`, cập nhật `iot/simulator/run_scenario.py` tùy chọn đồng bộ mốc `measuredAt` theo đồng hồ mô phỏng để tái lập kịch bản nhiều ngày liên tục.
- **DoD:** `python3 iot/simulator/test_simulator.py` pass 100%.

### `P3-TV3-04` — Kiểm thử E2E Phase 3 toàn hệ thống (Web + Desktop + Android + `AUTOMATIC`)
- [x] Kiểm thử luồng **`AUTOMATIC` (`DEC-015`):** tạo `control_policy`, bật `AUTOMATIC`, chạy kịch bản `overheat` trên simulator → Backend tự phát lệnh quạt an toàn → thiết bị ACK → chạy kịch bản `sensor-fault` → kiểm chứng Backend chặn lệnh tự động và thiết bị tự về Safe-State.
- [x] Kiểm thử đồng bộ 3 client (**Web + Desktop Electron + Android**) cùng nối 1 Backend thật.
- [x] Cập nhật kết quả kiểm thử Phase 3 vào [E2E_VERIFICATION_REPORT.md](../../quality/E2E_VERIFICATION_REPORT.md).
- **DoD:** Có bằng chứng chạy pass (log / ảnh chụp màn hình Desktop & Android) và không còn bug nghiêm trọng.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
cd apps/android && ./gradlew testDebugUnitTest assembleDebug
python3 iot/simulator/test_simulator.py
bash scripts/check_standard.sh
```
