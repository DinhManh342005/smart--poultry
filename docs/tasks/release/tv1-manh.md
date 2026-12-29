# Nhiệm vụ Chặng Phát hành (`Release v3.0.2`) — TV1 (Mạnh)

- **Vai trò:** Hoàn thiện Báo cáo đồ án, Sơ đồ Draw.io, Chụp minh họa Web/AI/Desktop & Phát hành `Release v3.0.2`
- **Trạng thái:** **Hoàn tất** (chỉ chờ ghép nốt 2 hình IoT cuối từ TV3 để xuất PDF nộp)

---

## 1. `REL-TV1-01` — Hoàn thiện Báo cáo Word & 10/10 Sơ đồ Draw.io
- [x] Hoàn thiện nội dung 4 chương chuẩn thể thức Học viện Kỹ thuật Mật mã (Times New Roman 14pt, 3 section đánh số trang, Mục lục Hình & Bảng có liên kết nhảy trực tiếp `Fig_*` / `Tbl_*`).
- [x] Thiết kế và chuẩn hóa bộ 10 sơ đồ vector đen-trắng (chữ 15–17pt) trong `SMART_POULTRY_DIAGRAMS.drawio` và chèn hoàn chỉnh **10/10 sơ đồ** (`Hình 1.1`, `2.1`–`2.7`, `3.2`, `3.3`) vào báo cáo.

## 2. `REL-TV1-02` — Chụp & Chèn ảnh thực tế Web, AI & Desktop (8 hình)
- [x] **`Hình 4.1`:** Suy luận thật `YOLO11s` đa chuồng (`chicken_yolov11s_finetuned.pt`, `imgsz=960, conf=0.35`) + `DBSCAN` trên ảnh chuồng có máng ăn đỏ & chuồng tụ đàn.
- [x] **`Hình 4.2`:** Màn hình **AI Insights** (dự báo 10 phút `Chronos-Bolt-Tiny`, đánh giá rủi ro & khuyến nghị).
- [x] **`Hình 4.3`:** Màn hình **Dashboard** Web App ghép song song 2 chế độ **Light Daylight Glass** & **Dark Nocturne Glass**.
- [x] **`Hình 4.4` – `Hình 4.7`:** Các màn hình **Giám sát IoT**, **Cảnh báo (`Alerts`)**, **Điều khiển 3 chế độ** và **Camera & AI Vision**.
- [x] **`Hình 4.9`:** Cài đặt thực tế bản **`.deb` (`v3.0.2`)** trên Ubuntu, chụp cửa sổ Desktop Electron (`Ctrl+,` cấu hình server + Native OS Notification `CRITICAL` + icon dock).
- [x] Ghép ảnh **`Hình 4.10`** (Android 4 tab) vào báo cáo.

## 3. `REL-TV1-03` — Chuẩn hóa phát hành `v3.0.2` lên GitHub Releases
- [x] Cập nhật bảng **Tải ứng dụng cho người dùng cuối (Downloads)** trên `README.md` trỏ trực tiếp tới [GitHub Releases](https://github.com/DinhManh342005/smart--poultry/releases/latest).
- [x] Nâng cấp `apps/desktop/assets/icon.ico` lên `256×256` và chuyển gói Linux sang bộ cài chuẩn **`.deb`** (nháy đúp cài trực tiếp trên Ubuntu/Debian).
- [x] Phát hành thành công bản **`v3.0.2`** đầy đủ 4 bộ cài (Windows Setup `.exe`, Windows Portable `.exe`, Linux `.deb`, Android `.apk`) và cài nghiệm thu trực tiếp như người dùng cuối.
- [ ] Ghép nốt 2 hình IoT (`Hình 3.1`, `Hình 4.8`) từ TV3 → `Update Field` Mục lục → xuất PDF nộp bài.
