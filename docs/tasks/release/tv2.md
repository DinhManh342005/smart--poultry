# Nhiệm vụ Chặng Phát hành (`Release v1.0.0`) — TV2 (Đạt)

- **Vai trò:** Phát hành Desktop App (Windows `.exe` / Linux `.AppImage`) lên GitHub Releases & Hoàn thiện phần Kiến trúc/Backend/Web/Desktop trong Báo cáo chung
- **Thư mục sở hữu chính:** `.github/workflows/`, `apps/desktop/`, `README.md`, file báo cáo chung & `SMART_POULTRY_DIAGRAMS.drawio`
- **Nhánh Git đề xuất:** `feature/release-workflow-and-desktop-dist`

---

## 1. `REL-TV2-01` — Xây dựng CI/CD phát hành tự động lên GitHub Releases (`.github/workflows/release.yaml`)
- [ ] Tạo workflow `.github/workflows/release.yaml` kích hoạt khi push tag `v*` (vd `v1.0.0`) và hỗ trợ chạy thủ công (`workflow_dispatch`):
  - **Job `build-desktop-linux` (`ubuntu-latest`, Node 22 LTS):** build `apps/web` → chạy `cd apps/desktop && npm ci && npm run package:linux` → chuẩn hóa tên file `Smart-Poultry-Desktop-Linux-v1.0.0.AppImage`.
  - **Job `build-desktop-windows` (`windows-latest`, Node 22 LTS):** build `apps/web` → chạy `cd apps/desktop && npm ci && npm run package:win` → chuẩn hóa tên file `Smart-Poultry-Desktop-Windows-Setup-v1.0.0.exe` và `Smart-Poultry-Desktop-Windows-Portable-v1.0.0.exe`.
  - **Job `build-android-apk`:** ghép cấu hình build Gradle từ TV3 để sinh file `Smart-Poultry-Android-v1.0.0.apk`.
  - **Job `publish-release` (`softprops/action-gh-release@v2`, quyền `contents: write`):** tự động tạo trang **GitHub Release** đính kèm đầy đủ 4 file trên vào mục **Assets**, kèm phần mô tả Release Notes trực quan (bảng hướng dẫn chọn file theo Windows / Linux / Android và 3 bước sử dụng).
- [ ] Bổ sung mục **"Tải ứng dụng cho người dùng cuối (Downloads)"** nổi bật ngay đầu `README.md` với bảng link trỏ trực tiếp tới trang **GitHub Releases (`.../releases/latest`)** để bất kỳ ai mở trang dự án đều thấy và tải được ngay.
- [ ] Kiểm thử chạy thử workflow (bằng `workflow_dispatch` hoặc tag thử nghiệm) và chạy thử trực tiếp bản đóng gói `.exe` / `.AppImage` trên máy thật (`Ctrl+,` đổi `API_BASE_URL`, System Tray, Native OS Notification khi có `CRITICAL`).

## 2. `REL-TV2-02` — Chỉnh sửa sơ đồ Draw.io & Chèn trực tiếp vào Báo cáo chung (4 sơ đồ)
Mở file `SMART_POULTRY_DIAGRAMS.drawio` (hoặc đối chiếu mã `@startuml` trong báo cáo), căn chỉnh bố cục đẹp, rõ chữ, xuất ảnh PNG nét (`Zoom 200%–300%`) và **chèn trực tiếp vào file báo cáo chung** (xóa khối code `@startuml` tương ứng):
- [ ] **`Hình 2.1`:** Sơ đồ kiến trúc tổng thể và các ranh giới tin cậy (Trust Boundaries).
- [ ] **`Hình 2.4`:** Sơ đồ quan hệ thực thể (ERD) các bảng cốt lõi MySQL 8.4.
- [ ] **`Hình 3.2`:** Sơ đồ kiến trúc gói 13 module miền nghiệp vụ và gói `common` trong Backend Core.
- [ ] **`Hình 3.3`:** Sơ đồ triển khai hạ tầng container Docker Compose, Cloudflare Tunnel và 3 nền tảng ứng dụng khách.

## 3. `REL-TV2-03` — Chụp ảnh thực tế Web & Desktop và Chèn trực tiếp vào Báo cáo chung (5 hình)
Chụp ảnh rõ nét (đã có tên *Trang trại Gia cầm Thông minh*) và **chèn trực tiếp thay thế khung vàng placeholder** trong file báo cáo chung:
- [ ] **`Hình 4.3`:** Giao diện **Dashboard** Web App ở cả 2 chế độ **Light Daylight Glass** và **Dark Nocturne Glass**.
- [ ] **`Hình 4.5`:** Giao diện **Quản lý Cảnh báo (`Alerts`)** mở chi tiết bằng chứng (`evidence`) và trạng thái xử lý.
- [ ] **`Hình 4.6`:** Giao diện **Điều khiển thiết bị** 3 chế độ (`MANUAL` / `AI_ASSISTED` / `AUTOMATIC`) và lịch sử lệnh `ACKNOWLEDGED`.
- [ ] **`Hình 4.7`:** Giao diện **Camera & AI Vision** trên Web hiển thị số gà, phân bố 3 vùng và cảnh báo tụ đàn DBSCAN.
- [ ] **`Hình 4.9`:** Ứng dụng **Desktop (Electron)** chạy chế độ **System Tray**, hộp thoại `Ctrl+,` cấu hình server và thông báo **Native OS Notification** mức `CRITICAL`.

---

## Kết quả cuối & Trải nghiệm nghiệm thu (như người dùng cuối)
1. **Vị trí hiển thị sản phẩm trực quan cho người dùng cuối:**
   - Trên trang chủ `README.md` của repository có bảng **Downloads** trỏ thẳng tới `https://github.com/<owner>/<repo>/releases/latest`.
   - Tại trang **GitHub Releases (`v1.0.0`)**, mục **Assets** hiển thị rõ ràng, bấm tải trực tiếp 1 click được các file:
     - `Smart-Poultry-Desktop-Windows-Setup-v1.0.0.exe` (bộ cài Windows)
     - `Smart-Poultry-Desktop-Windows-Portable-v1.0.0.exe` (chạy thẳng Windows không cần cài)
     - `Smart-Poultry-Desktop-Linux-v1.0.0.AppImage` (chạy thẳng trên Linux)
     - `Smart-Poultry-Android-v1.0.0.apk` (ghép cùng TV3)
2. **Kịch bản nghiệm thu người dùng cuối (TV1 tải thử trực tiếp):**
   - Người dùng cuối **không cần cài Node.js, không chạy lệnh `npm` hay mở code**: chỉ cần tải file `.AppImage` / `.exe` từ trang **GitHub Releases** $\rightarrow$ bấm đúp mở ứng dụng $\rightarrow$ bấm `Ctrl+,` nhập địa chỉ Backend $\rightarrow$ đăng nhập và nhận được thông báo hệ điều hành khi có cảnh báo `CRITICAL`.
3. **Về Báo cáo chung:** Đã chèn hoàn chỉnh **4 sơ đồ (`Hình 2.1, 2.4, 3.2, 3.3`)** và **5 ảnh thực tế (`Hình 4.3, 4.5, 4.6, 4.7, 4.9`)** đúng vị trí, căn giữa, sắc nét, không vỡ chữ, không còn khối mã `@startuml` hay khung ghi chú thừa.
4. **Cổng chất lượng bắt buộc trước khi mở PR:**
   ```bash
   cd apps/desktop && npm run lint && npm test
   bash scripts/check_standard.sh
   ```
