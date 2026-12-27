# Project Baseline — Smart Poultry

**Phiên bản chốt:** `1.0.0` (Phase 3 hoàn tất — `2026-12-27`)  
**Phạm vi hệ thống:** Hệ thống giám sát và quản lý trang trại gà thịt thông minh tích hợp IoT và AI, vận hành đồng bộ trên **3 nền tảng giao diện** (**Web React**, **Desktop Electron**, **Android Kotlin/Compose**).

## 1. Miền nghiệp vụ cốt lõi
- **Quản lý chăn nuôi:** Trang trại, chuồng nuôi (`houses`), đàn gà theo chu kỳ 42 ngày (`flocks`), nhật ký cám/nước/chăm sóc (`care`), và thư viện kiến thức thú y.
- **Giám sát IoT thời gian thực:** ESP32/Wokwi (2 vùng `ZONE_A`/`ZONE_B` với DHT22 + MQ2, màn hình LCD 20×4 I2C) & CLI simulator gửi telemetry qua HTTP + `X-Device-Token`; hỗ trợ đồng hồ mô phỏng dùng chung (`Simulation Clock`, `DEC-011`).
- **Trí tuệ nhân tạo (`services/ai`):**
  - Nhận diện & đếm gà, chia 3 vùng, phát hiện tụ đàn DBSCAN bằng model `YOLO11s` fine-tune đa chuồng (`mAP@0.5 = 0.9537`).
  - Phát hiện bất thường chuỗi thời gian (Statistical/RoC Ensemble), dự báo nhiệt độ/độ ẩm 10 phút bằng `Amazon Chronos-Bolt-Tiny`, và chấm điểm rủi ro theo ngưỡng động từng chuồng (`DEC-016`).
- **Điều khiển thiết bị & an toàn (`DEC-015`):** Hỗ trợ đầy đủ 3 chế độ **`MANUAL`**, **`AI_ASSISTED`** và **`AUTOMATIC`** (Quạt `GPIO26` + Đèn sưởi `GPIO27` với khóa chéo nhiệt 2 chiều). Chế độ `AUTOMATIC` bắt buộc có `control_policy` hợp lệ, chỉ dùng cảm biến `GOOD`, tôn trọng giới hạn cứng/cooldown và Safe-State Matrix (`watchdog 90s`, `sensor-fault 3 chu kỳ`). **AI không bao giờ gọi trực tiếp thiết bị.**
- **Phân quyền & kiểm toán (`DEC-020`):** JWT stateless + `revoked_tokens`, 3 vai trò (`ADMIN`, `FARM_MANAGER`, `STAFF` giới hạn theo `user_house_assignments`), ghi nhận đầy đủ `audit_logs` và báo cáo xuất file.
