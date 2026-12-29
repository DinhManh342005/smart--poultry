# Nhiệm vụ Chặng Phát hành (`Release v1.0.0`) — TV3 (Thiều)

- **Vai trò:** Phát hành Android `.apk` lên GitHub Releases, Tổng duyệt Demo IoT/Wokwi & Hoàn thiện phần IoT/Sequence/State/Android trong Báo cáo chung
- **Thư mục sở hữu chính:** `apps/android/`, `iot/`, file báo cáo chung & `SMART_POULTRY_DIAGRAMS.drawio`
- **Nhánh Git đề xuất:** `feature/release-android-apk-and-demo-qa`

---

## 1. `REL-TV3-01` — Đóng gói Android `.apk` & Ghép vào quy trình GitHub Releases
- [ ] Xác minh `apps/android/` biên dịch và pass unit tests sạch:
  ```bash
  cd apps/android && ./gradlew testDebugUnitTest assembleDebug
  ```
- [ ] Chuẩn hóa cấu hình đóng gói file APK (sẵn sàng đổi tên thành `Smart-Poultry-Android-v1.0.0.apk`), đảm bảo màn hình `LoginScreen` cho phép người dùng cuối nhập/chọn trực tiếp URL Backend (IP LAN hoặc Cloudflare Tunnel `https://*.trycloudflare.com/api/v1`) mà không cần build lại app.
- [ ] Cung cấp & phối hợp cùng TV2 (Đạt) ghép job `build-android-apk` (JDK 17 + `gradle/actions/setup-gradle`) vào `.github/workflows/release.yaml` để file `.apk` tự động xuất hiện cùng bộ cài Desktop trên trang **GitHub Releases**.
- [ ] Cài thử file `.apk` thực tế lên điện thoại Android thật (hoặc Android Emulator nối Backend qua `10.0.2.2:8080` / Cloudflare Tunnel), xác nhận đăng nhập, xem 4 tab vận hành, nhận cảnh báo và điều khiển quạt hoạt động mượt.
- [ ] Tổng duyệt demo **Wokwi Web** (`iot/simulator/tv3-wokwi/`) qua Cloudflare Tunnel + kiểm tra `python3 iot/simulator/test_simulator.py` đạt **6/6 PASS**.

## 2. `REL-TV3-02` — Chỉnh sửa sơ đồ Draw.io & Chèn trực tiếp vào Báo cáo chung (4 sơ đồ)
Mở file `SMART_POULTRY_DIAGRAMS.drawio` (hoặc đối chiếu mã `@startuml` trong báo cáo), căn chỉnh bố cục đẹp, rõ chữ, xuất ảnh PNG nét (`Zoom 200%–300%`) và **chèn trực tiếp vào file báo cáo chung** (xóa khối code `@startuml` tương ứng):
- [ ] **`Hình 2.2`:** Sơ đồ khối phần cứng nút IoT ESP32 đa vùng, cơ cấu chấp hành và màn hình LCD 20×4 I2C.
- [ ] **`Hình 2.3`:** Biểu đồ tuần tự luồng thu thập Telemetry, kích hoạt Cảnh báo, đánh giá Rủi ro AI và Điều khiển thiết bị kèm phản hồi ACK.
- [ ] **`Hình 2.5`:** Biểu đồ tuần tự luồng tải lên Media (Local / Backblaze B2) và xử lý AI Vision bất đồng bộ.
- [ ] **`Hình 2.6`:** Biểu đồ máy trạng thái điều khiển 3 chế độ (`MANUAL` / `AI_ASSISTED` / `AUTOMATIC`), khóa chéo nhiệt và chuyển trạng thái an toàn `Safe-State`.

## 3. `REL-TV3-03` — Chụp ảnh thực tế IoT, Wokwi & Android và Chèn trực tiếp vào Báo cáo chung (4 hình)
Chụp ảnh rõ nét và **chèn trực tiếp thay thế khung vàng placeholder** trong file báo cáo chung:
- [ ] **`Hình 3.1`:** Mạch mô phỏng **ESP32 trên Wokwi Web** đang chạy: thấy rõ màn hình **LCD 20×4** hiển thị đủ 4 dòng (`ZA`, `ZB`, `FAN/HTR`, `NET:OK SAFE:OK`), 2 cụm `DHT22 + MQ-2`, 2 LED `FAN`/`HEATER` và Serial Monitor in log HTTP `200`.
- [ ] **`Hình 4.4`:** Giao diện **Giám sát IoT** gom theo `ZONE_A` / `ZONE_B` và đồ thị lịch sử cảm biến trên Web App.
- [ ] **`Hình 4.8`:** Cửa sổ Terminal chạy `python3 iot/simulator/run_scenario.py --scenario sensor-fault --cycles 6 --interval 2`, thấy rõ dòng log `[SAFE ]` kích hoạt **`ENTER SAFE-STATE`** (`FAN=50%`, `HEATER=OFF`).
- [ ] **`Hình 4.10`:** Giao diện **Android App** (ghép 2–4 màn hình trên Emulator hoặc điện thoại thật): Dashboard (`GlassCard`), IoT & Cảnh báo theo Zone, Điều khiển quạt và Camera AI.

---

## Kết quả cuối & Trải nghiệm nghiệm thu (như người dùng cuối)
1. **Vị trí hiển thị sản phẩm trực quan cho người dùng cuối:**
   - Tại trang **GitHub Releases (`https://github.com/<owner>/<repo>/releases/latest`)**, mục **Assets** hiển thị trực tiếp file **`Smart-Poultry-Android-v1.0.0.apk`** (nằm cùng bộ cài Windows/Linux) kèm hướng dẫn cài 2 bước trên Android.
2. **Kịch bản nghiệm thu người dùng cuối (TV1 tải thử trực tiếp):**
   - Người dùng cuối **không cần mở Android Studio hay chạy Gradle**: chỉ cần mở link **GitHub Releases** trên điện thoại Android $\rightarrow$ bấm tải **`Smart-Poultry-Android-v1.0.0.apk`** $\rightarrow$ bấm cài đặt $\rightarrow$ mở app, nhập địa chỉ máy chủ Backend trên màn hình Đăng nhập $\rightarrow$ đăng nhập và xem dữ liệu thực trên cả 4 tab vận hành.
3. **Về Báo cáo chung:** Đã chèn hoàn chỉnh **4 sơ đồ (`Hình 2.2, 2.3, 2.5, 2.6`)** và **4 ảnh thực tế (`Hình 3.1, 4.4, 4.8, 4.10`)** đúng vị trí, căn giữa, sắc nét, không còn khối mã `@startuml` hay khung ghi chú thừa.
4. **Cổng chất lượng bắt buộc trước khi mở PR:**
   ```bash
   cd apps/android && ./gradlew testDebugUnitTest assembleDebug
   NO_PROXY="127.0.0.1,localhost" python3 iot/simulator/test_simulator.py
   bash scripts/check_standard.sh
   ```
