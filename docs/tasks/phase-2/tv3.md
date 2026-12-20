# Nhiệm vụ Phase 2 — TV3 

- **Vai trò:** IoT / Firmware ESP32 / Wokwi / Simulator & Kiểm thử tích hợp E2E
- **Thư mục sở hữu chính:** `iot/`, `docs/quality/`
- **Nhánh Git đề xuất:**
  - `feature/iot-e2e-integration`
  - `feature/qa-e2e-scenarios`
- **Quyết định liên quan:** `DEC-006`, `DEC-008`, `DEC-011`, `DEC-015` (xem [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

---

## Chặng 1 — Kết nối khép kín IoT / Wokwi / Simulator với Backend mới

### `P2-TV3-01` — Đồng bộ Firmware ESP32/Wokwi & Simulator với Backend hiện tại
- [x] Kiểm tra và cập nhật `iot/firmware/` và `iot/simulator/` gửi đúng payload [TELEMETRY_CONTRACT.md](../../contracts/iot/TELEMETRY_CONTRACT.md):
  - Header `X-Device-Token` và `ngrok-skip-browser-warning: true` (khi chạy qua tunnel).
  - Trường `messageId` duy nhất để Backend dedup đúng, `sourceType: "SIMULATED"`.
- [x] Hoàn thiện vòng lặp polling lệnh theo [COMMAND_CONTRACT.md](../../contracts/iot/COMMAND_CONTRACT.md):
  - `GET /api/v1/devices/{deviceId}/commands/pending`
  - Cập nhật trạng thái quạt/đèn úm trên Wokwi/simulator
  - Gửi `POST /api/v1/devices/{deviceId}/commands/{commandId}/ack` trả kết quả thực tế.
- **DoD:** Gửi lệnh bật/tắt quạt từ Web UI → Wokwi/Simulator nhận được lệnh và gửi ACK → Web UI chuyển trạng thái lệnh sang `ACKNOWLEDGED`.

### `P2-TV3-02` — Bộ 3 kịch bản mô phỏng môi trường 1-lệnh (`DEC-008`, `DEC-011`)
- [x] Xây dựng/hoàn thiện 3 kịch bản chạy simulator rõ ràng trong `iot/simulator/`:
  1. **Bình thường:** nhiệt độ/độ ẩm/NH₃ dao động trong ngưỡng `NORMAL` (để test biểu đồ mượt).
  2. **Quá nhiệt + NH₃ cao:** tăng dần vượt `ATTENTION` → `CRITICAL` để kích hoạt Alert, AI Anomaly/Forecast và gợi ý bật quạt.
  3. **Cảm biến lỗi / mất kết nối:** gửi `quality: "BAD"` hoặc ngưng gửi quá ngưỡng `stale-threshold-seconds` để kiểm tra cảnh báo thiết bị lỗi/mất kết nối.
- **DoD:** Có hướng dẫn chạy 1 lệnh trong `iot/README.md`, ai trong nhóm cũng tái lập được 3 kịch bản.

---

## Chặng 2 — Safe-state phần cứng & Nghiệm thu E2E toàn hệ thống

### `P2-TV3-03` — Cơ chế Safe-state phía thiết bị (`DEC-015`)
- [x] Cài đặt watchdog/timeout phía ESP32/Wokwi: nếu mất kết nối Backend quá ngưỡng cấu hình hoặc cảm biến đọc sai liên tiếp, tự động đưa quạt/đèn về trạng thái an toàn (tắt đèn sưởi khi quá nhiệt, giữ thông gió mức an toàn) và log rõ sự kiện.
- [x] Cập nhật bảng safe-state theo từng loại thiết bị vào tài liệu IoT để hỗ trợ Owner duyệt `DEC-015`.
- **DoD:** Mô phỏng ngắt mạng trên Wokwi/Simulator chứng minh thiết bị tự về safe-state đúng thời gian.

### `P2-TV3-04` — Chạy & ghi nhận kết quả kiểm thử E2E toàn hệ thống
- [x] Thực thi đầy đủ kịch bản trong [MEDIA_AI_E2E_TEST_PLAN.md](../../quality/MEDIA_AI_E2E_TEST_PLAN.md) và [TEST_STRATEGY.md](../../quality/TEST_STRATEGY.md):
  - **Luồng 1 (IoT → Điều khiển):** `Simulator/Wokwi → Telemetry → Alert → AI Risk/Forecast → Web Dashboard → Lệnh quạt → ACK`.
  - **Luồng 2 (Camera → B2 → AI):** `Web Upload ảnh/video → Backblaze B2 (và chế độ local) → Complete → AI YOLO + DBSCAN → Web hiển thị kết quả`.
  - **Luồng 3 (Phân quyền):** Kiểm tra đăng nhập & giới hạn quyền giữa `admin`, `manager`, `staff`.
- [x] Ghi lại kết quả thực tế (pass/fail, bug còn tồn đọng nếu có) tại [E2E_VERIFICATION_REPORT.md](../../quality/E2E_VERIFICATION_REPORT.md) để nhóm chốt trước buổi báo cáo.
- **DoD:** Cả 3 luồng E2E đều có bằng chứng chạy thành công (log/ảnh chụp) và không còn bug nghiêm trọng.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
bash scripts/check_standard.sh
# Chạy kèm test simulator/contract trong iot/ (nếu có) và đối chiếu lại với Backend đang chạy
```
