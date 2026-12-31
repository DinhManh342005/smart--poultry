# 🐔 SMART POULTRY — CẨM NANG BẢO VỆ ĐỒ ÁN (CHIA 3 THÀNH VIÊN)

![TV1 Mạnh](https://img.shields.io/badge/🟠_TV1_Mạnh-AI_·_Cloud_B2_·_Web_UI-ea580c?style=for-the-badge)
![TV2 Đạt](https://img.shields.io/badge/🔵_TV2_Đạt-Backend_Core_·_Control_·_Desktop-2563eb?style=for-the-badge)
![TV3 Thiều](https://img.shields.io/badge/🟢_TV3_Thiều-ESP32_Wokwi_·_Simulator_·_Android-16a34a?style=for-the-badge)
![Status](https://img.shields.io/badge/✅_Code_Verified-95%25_Khớp_Báo_Cáo-0d9488?style=for-the-badge)

> 🎯 **Cách dùng nhanh:** Mỗi anh em chỉ cần xem **Mục 0 (1 phút)** + **Đúng phần màu của mình (3 phút)** là nắm trọn sơ đồ, biểu đồ số liệu và bấm mở đúng dòng code trong 3 giây khi giảng viên hỏi.

---

## 🗺️ 0. Sơ đồ Kiến trúc Tổng thể & Phân vùng 3 Thành viên

![Kiến trúc tổng thể Smart Poultry](assets/architecture.svg)

![Sơ đồ phân vùng trách nhiệm 3 thành viên](assets/defense_team_map.svg)

> [!IMPORTANT]
> **🚨 4 Lưu ý "vàng" để không bấm nhầm file trước mặt hội đồng:**
> 1. 🔌 **Show code nhúng ESP32:** Luôn mở [iot/simulator/tv3-wokwi/sketch.ino](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/iot/simulator/tv3-wokwi/sketch.ino) *(1.182 dòng chạy thật)*. **Đừng** mở `iot/firmware/` vì đó chỉ là khung C++ mẫu chưa nối Wi-Fi.
> 2. 🔥 **Show code Khóa chéo nhiệt (Quạt ↔ Đèn sưởi):** Mở ở Backend [AutomaticControlService.java:500-513](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/control/service/AutomaticControlService.java#L500-L513). Còn ở ESP32 [sketch.ino:726-766](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/iot/simulator/tv3-wokwi/sketch.ino#L726-L766) là **Watchdog Safe-State** (`FAN=50%, HEATER=OFF`).
> 3. 📊 **Hai con số `mAP@0.5` của YOLO11s:** **`0.9537`** là tập val đa chuồng (649 ảnh khi train Colab); còn **`0.7848`** (`MAE = 5.43 con`) trong `vision_finetuned_metrics.json` là test trên 100 ảnh Kipster siêu đông (~118 gà/ảnh).
> 4. 📱 **App Android xịn hơn báo cáo:** Báo cáo ghi 4 tab, nhưng code thật có tới **11 màn hình** (4 tab đáy + menu trượt trái).

---

## 🟠 PHẦN 1 — ĐINH ĐỨC MẠNH (TV1): Kiến trúc, AI Service, Cloud B2 & Web UI

![Đường ống AI và Biểu đồ thực nghiệm](assets/defense_ai_charts.svg)

### ✨ 3 Ý Thuyết trình Cốt lõi
- 🏗️ **Tách dịch vụ & Khóa an toàn AI:** Tách Backend (giao dịch ACID, độc quyền phát lệnh) khỏi AI FastAPI (nặng CPU/GPU). Cổng CI [check_standard.sh:9-11](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/scripts/check_standard.sh#L9-L11) chặn cứng nếu AI import thư viện MQTT/GPIO.
- 🧠 **AI Định lượng Đa thể thức (`services/ai/`):**
  - 👁️ **Vision 3 tầng:** **YOLO11s** fine-tune 4.327 ảnh (`imgsz=960, conf=0.35`, trị dứt điểm lỗi nhầm máng ăn đỏ) ➔ **Shapely Center-Point** chia 3 vùng không đếm trùng ➔ **DBSCAN** (`eps=0.10, min_samples=4`) bắt cụm gà tụ đàn.
  - 📈 **Time-Series & Risk:** Dự báo 10 phút bằng **Chronos-Bolt-Tiny** (`[q10, q50, q90]`, có auto-fallback về baseline tốt nhất); phát hiện bất thường **Ensemble** (MAD/IQR + RoC + Chronos Residual); chấm điểm Risk dùng ngưỡng động từng chuồng.
- ☁️ **Media Kép & Web Glassmorphism (`apps/web/`):** Tự viết ký **AWS SigV4** cho Backblaze B2 (Presigned PUT/GET giúp AI không cần giữ S3 secret key) + fallback Local. Web React 18 Sáng/Tối, tự tạm dừng polling khi ẩn tab.

### 🔍 Bảng Hỏi & Mở Code Ngay (Mạnh)

| ❓ Giảng viên hỏi | 💡 Câu chốt trả lời | 📂 Bấm mở file ngay |
|---|---|---|
| *YOLO11s chia 3 vùng và bắt gà tụ đàn thế nào?* | Lấy tâm `(x, y)` chuẩn hóa ➔ `Shapely` gán đúng 1 vùng không đếm kép ➔ `DBSCAN(0.10, 4)` tìm cụm mật độ cao bất thường. | [detector.py:38-102](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/app/pipelines/vision/detector.py#L38-L102) · [region_mapper.py:13-64](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/app/pipelines/vision/region_mapper.py#L13-L64) · [clustering.py:11-55](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/app/pipelines/vision/clustering.py#L11-L55) |
| *Tự làm sạch dataset và train thật ở đâu?* | Gộp 4.327 ảnh (GEL + Aziz có máng ăn đỏ + Kipster), khử box trùng `IoU >= 0.90`, train 40 epochs ở `960px` trên Colab T4. | [prepare_yolo_dataset.py](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/scripts/prepare_yolo_dataset.py) · [finetune_broiler_yolo11s.ipynb](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/scripts/finetune_broiler_yolo11s.ipynb) |
| *Chronos-Bolt tính bất định & fallback ra sao?* | Lấy `q50`, bất định `(q90-q10)/2`. Luôn chấm MAE holdout 3 baseline thống kê để tự fallback nếu Chronos lỗi. | [chronos_bolt.py:22-76](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/app/pipelines/forecasting/chronos_bolt.py#L22-L76) · [timeseries_service.py:249-262](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/app/services/timeseries_service.py#L249-L262) |
| *Điểm Risk có bị pha loãng khi chỉ 1 cảm biến vọt cao?* | Không! Ngoài tổng trọng số `>= 0.70`, chỉ riêng `sensor_score >= 0.95` là đẩy thẳng lên mức cao nhất `PRIORITY_CHECK`. | [aggregator.py:62-92](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/app/pipelines/risk/aggregator.py#L62-L92) · [rule_baseline.py:17-163](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/ai/app/pipelines/anomaly/rule_baseline.py#L17-L163) |
| *Upload B2 không dùng AWS SDK viết kiểu gì?* | Tự ký `AWS4-HMAC-SHA256` bằng Java 21 `HttpClient`, cấp Presigned PUT/GET 15 phút + `@Scheduled` dọn vé treo > 60 phút. | [S3MediaStorage.java:162-260](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/media/storage/S3MediaStorage.java#L162-L260) · [MediaCleanupService.java:36-73](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/media/service/MediaCleanupService.java#L36-L73) |
| *Web vẽ khung YOLO & tự dừng poll khi ẩn tab ở đâu?* | `CameraVisionPage` vẽ tương tác bbox + 3 khu + vòng tròn DBSCAN; `useAutoRefresh` nghe `visibilitychange`. | [CameraVisionPage.tsx:855-905](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/apps/web/src/pages/CameraVisionPage.tsx#L855-L905) · [useAutoRefresh.ts:7-38](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/apps/web/src/lib/useAutoRefresh.ts#L7-L38) |

---

## 🔵 PHẦN 2 — ĐẶNG QUỐC ĐẠT (TV2): Backend Core, An toàn Điều khiển & Desktop App

![Sơ đồ điều khiển 3 chế độ và 9 cổng an toàn](assets/defense_control_safety.svg)

### ✨ 3 Ý Thuyết trình Cốt lõi
- 🗄️ **MySQL 29 Bảng UUID v7 & Phân quyền Phạm vi Chuồng (`services/backend/`):** Khóa chính **UUID v7** sắp theo mili-giây chống phân mảnh B-Tree. JWT HS256 khóa tài khoản sau **5 lần sai mật khẩu**; nhân viên `STAFF` bị khóa chặt vào chuồng được gán qua `user_house_assignments` (`403` nếu sang chuồng khác).
- 🛡️ **Điều khiển 3 Chế độ & 9 Cổng An toàn (`MANUAL` · `AI_ASSISTED` · `AUTOMATIC`):**
  - Đề xuất của AI chỉ lưu `PENDING_APPROVAL` (`executed=false`), bắt buộc con người bấm duyệt mới phát lệnh.
  - `AUTOMATIC` đi qua **9 cổng an toàn**: bắt buộc có Policy active, chặn cảm biến `BAD`/`STALE`, gộp đa vùng Zone A+B, nhường lệnh `MANUAL` `180s`, chống dao động (`cooldown 60s` + `hysteresis 1.0°C`) và **Khóa chéo nhiệt ép tắt đèn sưởi** ngay cả khi đang Manual Override.
- 🖥️ **Simulation Clock & Desktop Electron (`apps/desktop/`):** Đồng hồ mô phỏng toàn cục tua nhanh chu kỳ 42 ngày. Desktop Electron mở cầu nối `127.0.0.1` tránh CORS, ẩn xuống **System Tray** và poll `15s` bắn **Native OS Notification** cho cảnh báo `CRITICAL`.

### 🔍 Bảng Hỏi & Mở Code Ngay (Đạt)

| ❓ Giảng viên hỏi | 💡 Câu chốt trả lời | 📂 Bấm mở file ngay |
|---|---|---|
| *Sao dùng UUID v7? Khóa 5 lần đăng nhập sai làm thế nào?* | UUID v7 gắn 48-bit timestamp đầu giúp chèn nối đuôi B-Tree. `login()` dùng `noRollbackFor = BusinessException.class` để không mất bộ đếm sai khi ném lỗi `401`. | [UuidV7Generator.java:16-24](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/common/util/UuidV7Generator.java#L16-L24) · [IdentityService.java:83-102](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/identity/service/IdentityService.java#L83-L102) |
| *Chặn `STAFF` dùng Postman xem chuồng khác ở đâu?* | `UserHouseAccessService` kiểm tra trực tiếp bảng `user_house_assignments` ở tầng Service, trả `403 FORBIDDEN`. | [UserHouseAccessService.java:18-78](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/identity/service/UserHouseAccessService.java#L18-L78) · [StaffHouseScopeIntegrationTests.java](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/test/java/com/example/poultry/StaffHouseScopeIntegrationTests.java) |
| *Chứng minh AI không tự bật quạt được!* | AI chỉ lưu `PENDING_APPROVAL` (`executed=false`). Phải qua `acceptRecommendation()` kiểm tra hạn, cảm biến tươi và biên an toàn mới sinh lệnh `AI_ASSISTED`. | [ControlService.java:254-355](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/control/service/ControlService.java#L254-L355) |
| *Mở chỗ chặn cảm biến bẩn, gộp 2 vùng & khóa chéo nhiệt!* | `evaluateOnTelemetry` chặn `BAD`/`STALE`, `mergeHouseWideFreshGoodReadings` gộp Zone A+B, `auto-heater-overheat-interlock` ép tắt sưởi khẩn cấp. | [AutomaticControlService.java:142-212, 314-316, 500-555](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/control/service/AutomaticControlService.java#L142-L212) |
| *Gọi AI Vision lâu sao không nghẽn kết nối MySQL?* | Commit nhanh job `QUEUED` trả `201` ngay, rồi chạy HTTP sang AI trên bể luồng `aiVisionTaskExecutor` không giữ `@Transactional`. | [AiIntegrationService.java:108-129, 404-472](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/aiintegration/service/AiIntegrationService.java#L108-L129) |
| *Chống spam Alert & Desktop bắn thông báo ngầm thế nào?* | `AlertService` gộp theo `deduplicationKey` + cooldown `300s`. Desktop dùng `LocalDesktopBridge` bắt token cho `CriticalAlertWatcher` poll 15s bắn thông báo OS. | [AlertService.java:56-101](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/alert/service/AlertService.java#L56-L101) · [local-bridge.cjs:103-220](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/apps/desktop/src/local-bridge.cjs#L103-L220) · [alert-watcher.cjs:19-140](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/apps/desktop/src/alert-watcher.cjs#L19-L140) |

---

## 🟢 PHẦN 3 — NGUYỄN GIA THIỀU (TV3): Nhúng ESP32/Wokwi, Simulator & Android App

![Giao thức ESP32 Polling và Watchdog Safe-State 90s](assets/defense_iot_safestate.svg)

### ✨ 3 Ý Thuyết trình Cốt lõi
- 🔌 **Mạch ESP32 Đa vùng & Lập lịch Không chặn (`iot/simulator/tv3-wokwi/`):** Đo độc lập `ZONE_A` (`DHT22 GPIO19`, `MQ-2 GPIO34`) và `ZONE_B` (`DHT22 GPIO18`, `MQ-2 GPIO35` — dùng ADC1 tránh xung đột Wi-Fi), băm xung PWM Quạt (`GPIO26`), Đèn sưởi (`GPIO27`) và hiển thị **LCD 20×4 I2C**. Vòng lặp `millis()` 100% không dùng `delay()` gây treo.
- 🛟 **HTTPS Keep-Alive & Watchdog Safe-State Cục bộ (`DEC-006`, `DEC-015`):**
  - Chạy HTTPS cổng 443 xuyên Cloudflare Tunnel, xác thực hằng thời gian `X-Device-Token`, vòng đệm 8 khóa `idempotencyKey` chống lặp lệnh.
  - **Tự bảo vệ phần cứng:** Lỗi cảm biến **3 chu kỳ liên tiếp**, đứt Wi-Fi hoặc mất Backend **>= 90 giây** ➔ tự kích hoạt **Safe-State: Quạt `50%` chống ngạt, Tắt sưởi chống cháy**, LCD báo `SAFE:TRIG`.
- 📱 **Android Native Kotlin/Compose (`apps/android/`):** **11 màn hình** đồng bộ kính mờ Glassmorphism & nhãn tiếng Việt với Web, mã hóa JWT bằng `EncryptedSharedPreferences` (`AES256-GCM`), tải ảnh xác thực qua Coil 3 + OkHttp.

### 🔍 Bảng Hỏi & Mở Code Ngay (Thiều)

| ❓ Giảng viên hỏi | 💡 Câu chốt trả lời | 📂 Bấm mở file ngay |
|---|---|---|
| *ESP32 đọc cảm biến MQ-2 và lập lịch không `delay()` ở đâu?* | `loop()` dùng `millis()` gửi xen kẽ 2 zone mỗi `7.5s`, poll lệnh `5s`. MQ-2 lấy trung bình 8 mẫu ADC 12-bit trừ nền `1800` ra AQI `0..500`. | [sketch.ino:259-265, 342-383, 1149-1181](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/iot/simulator/tv3-wokwi/sketch.ino#L342-L383) |
| *Watchdog Safe-State trên ESP32 hoạt động thế nào?* | `evaluateSafeState()` bắt `consecutiveSensorFault >= 3`, mất Wi-Fi hoặc quá `90.000 ms` mất Backend ➔ ép `FAN=50%, HEATER=OFF`, tự thoát khi mạng/cảm biến sống lại. | [sketch.ino:726-766](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/iot/simulator/tv3-wokwi/sketch.ino#L726-L766) |
| *Chống lặp lệnh trên ESP32 và chống Timing Attack token thế nào?* | ESP32 lưu ring buffer 8 `idempotencyKey` (trùng thì chỉ gửi lại ACK). Backend so sánh `X-Device-Token` bằng `MessageDigest.isEqual` hằng thời gian. | [sketch.ino:273-286, 916-935](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/iot/simulator/tv3-wokwi/sketch.ino#L916-L935) · [DeviceTokenVerifier.java:26-59](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/services/backend/src/main/java/com/example/poultry/iot/service/DeviceTokenVerifier.java#L26-L59) |
| *CLI Simulator bắn sự cố và đồng bộ Simulation Clock ở đâu?* | `run_scenario.py` (100% Python chuẩn) phát 4 kịch bản `normal`/`overheat`/`cold`/`sensor-fault`, cờ `--use-sim-clock` đọc giờ từ `/simulation/clock`. | [run_scenario.py:42-165, 166-225](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/iot/simulator/run_scenario.py#L42-L165) |
| *Android mã hóa JWT, mở 11 màn hình & vẽ box YOLO ở đâu?* | `SessionStore` dùng `EncryptedSharedPreferences`; `MainApp` gồm 4 tab đáy + menu Drawer 10 mục; `CameraVisionScreen` vẽ khung YOLO lên `Canvas`. | [SessionStore.kt](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/apps/android/app/src/main/java/vn/edu/smartpoultry/android/data/local/SessionStore.kt) · [MainApp.kt:83-210](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/apps/android/app/src/main/java/vn/edu/smartpoultry/android/ui/MainApp.kt#L83-L210) · [CameraVisionScreen.kt](file:///home/manhdinh/Documents/PTPMNhung/CuoiKy/smart-poultry/apps/android/app/src/main/java/vn/edu/smartpoultry/android/ui/screens/CameraVisionScreen.kt) |

---

## ⚡ 4. Lệnh Demo Live 2 Phút Trước Hội Đồng

> [!TIP]
> Mở sẵn Web tại `http://localhost:5173` (tài khoản `manager` / `manager`, hoặc `staff` / `staff` để demo khóa chuồng `403`), sau đó chạy lần lượt:

```bash
# 1️⃣ Khởi động toàn bộ 4 container (MySQL + Backend :8080 + AI :8001 + Web :5173)
make up && make ps

# 2️⃣ Bắn kịch bản QUÁ NHIỆT -> Cảnh báo nhảy + Quạt tự quay 75-100% (khi bật AUTOMATIC)
python3 iot/simulator/run_scenario.py --scenario overheat --cycles 6 --interval 3

# 3️⃣ Bắn kịch bản ĐỨT CẢM BIẾN -> Backend chặn lệnh mù + Thiết bị tự vào SAFE-STATE (FAN=50%, HEATER=OFF)
python3 iot/simulator/run_scenario.py --scenario sensor-fault --cycles 5 --interval 3

# 4️⃣ Trên Wokwi Serial Monitor gõ nóng:  MODE A 1 (ép nóng 38.5°C)  |  SAFESTATE (ép bật Safe-State trên LCD)
# 5️⃣ Trên Web mục Camera AI, upload:     data/external/test_coop_normal.jpg  &  data/external/test_coop_huddling.jpg
```
