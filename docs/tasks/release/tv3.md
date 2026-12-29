# Nhiệm vụ Chặng Phát hành (`Release v3.0.2`) — TV3 (Thiều)

- **Vai trò:** Phát hành Android `.apk`, Workflow CI/CD Release & Hoàn thiện minh họa IoT/Wokwi
- **Thư mục sở hữu chính:** `apps/android/`, `iot/`, `.github/workflows/`
- **Trạng thái:** **Còn 2 ảnh chụp IoT cuối (`Hình 3.1`, `Hình 4.8`)**

---

## 1. `REL-TV3-01` — Đóng gói Android `.apk` & Workflow Release *(Đã hoàn tất — PR #27)*
- [x] Xây dựng `.github/workflows/release.yaml` gồm đủ 4 job tự động build Android `.apk`, Desktop Linux, Desktop Windows và đăng lên **GitHub Releases**.
- [x] Bổ sung preset kết nối **LAN Wi-Fi** trên màn hình Đăng nhập Android và kiểm thử unit test + build APK xanh trên CI.
- [x] Bàn giao ảnh **`Hình 4.10`** (Android 4 tab: Tổng quan, IoT & Cảnh báo, Điều khiển, Camera AI) đã chèn vào báo cáo chung.

## 2. `REL-TV3-02` — Tổng duyệt Demo IoT & Bàn giao 2 ảnh cuối cho Báo cáo
- [ ] Tổng duyệt demo nối **Wokwi Web** (`iot/simulator/tv3-wokwi/`) về Backend qua Cloudflare Tunnel và kiểm tra `python3 iot/simulator/test_simulator.py` (**6/6 PASS**).
- [ ] Chụp ảnh nét gửi TV1 (Mạnh) để hoàn thiện đủ 21/21 hình trong báo cáo:
  - **`Hình 3.1`:** Mạch mô phỏng **ESP32 trên Wokwi Web** đang chạy (`Start Simulation`): thấy rõ **LCD 20×4** hiển thị đủ 4 dòng (`ZA`, `ZB`, `FAN/HTR`, `NET:OK SAFE:OK`), 2 cụm `DHT22 + MQ-2`, 2 LED `FAN`/`HEATER` và Serial Monitor in log HTTP `200`.
  - **`Hình 4.8`:** Cửa sổ Terminal chạy thực tế `python3 iot/simulator/run_scenario.py --scenario sensor-fault --cycles 6 --interval 2` (nối Backend thật), thấy rõ dòng log `[SAFE ] ENTER SAFE-STATE` (`FAN=50%`, `HEATER=OFF`).

---

## Kết quả cuối & Tiêu chí nghiệm thu
1. Trang **GitHub Releases (`v3.0.2`)** đã phát hành thành công đủ 4 bộ cài (bao gồm `Smart-Poultry-Android-v3.0.2.apk`).
2. Hoàn tất bàn giao 2 ảnh chụp thực tế **`Hình 3.1`** và **`Hình 4.8`** để chốt bản PDF báo cáo cuối kỳ.
