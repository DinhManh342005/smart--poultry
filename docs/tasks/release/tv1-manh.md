# Nhiệm vụ Chặng Phát hành (`Release v1.0.0`) — TV1 (Mạnh)

- **Vai trò:** Hoàn thiện phần AI trong Báo cáo chung, Rà soát bản nộp cuối & Phát hành Release `v1.0.0`
- **Phạm vi chính:** File báo cáo chung (`BAO_CAO_DO_AN_SMART_POULTRY.docx`), `SMART_POULTRY_DIAGRAMS.drawio`, GitHub Releases

---

## 1. `REL-TV1-01` — Chỉnh sơ đồ & Chèn ảnh mảng AI vào Báo cáo chung
- [ ] Mở file `SMART_POULTRY_DIAGRAMS.drawio`, rà soát/chỉnh sửa đẹp và xuất PNG nét (`Zoom 200%–300%`) rồi **chèn trực tiếp vào file báo cáo chung** (thay khối `@startuml`) cho **2 sơ đồ**:
  - **`Hình 1.1`:** Sơ đồ Use Case tổng quát các tác nhân và nhóm chức năng.
  - **`Hình 2.7`:** Sơ đồ đường ống xử lý Thị giác máy tính (`YOLO11s + DBSCAN`) và Chuỗi thời gian (`Chronos-Bolt-Tiny`).
- [ ] Chụp và **chèn trực tiếp vào file báo cáo chung** (thay khung vàng placeholder) **2 ảnh thực tế**:
  - **`Hình 4.1`:** Đối chiếu nhận diện `YOLO11s` trước và sau fine-tune đa chuồng trên ảnh có máng ăn treo màu đỏ (`test_coop_normal.jpg`).
  - **`Hình 4.2`:** Biểu đồ dự báo nhiệt độ/độ ẩm 10 phút kèm dải bất định `[q10, q90]` của `Chronos-Bolt-Tiny` trên màn hình **AI Insights**.

## 2. `REL-TV1-02` — Tổng kiểm tra Báo cáo, Nghiệm thu như người dùng cuối & Gắn tag `v1.0.0`
- [ ] Kiểm tra Trang bìa (thông tin 3 thành viên, GVHD, dấu cách tên đề tài trang bìa phụ), rà soát toàn bộ 21 hình vẽ & 26 bảng biểu sau khi TV2 và TV3 chèn xong phần của mình.
- [ ] Cập nhật tự động **Mục lục** (`Update Field → Update entire table`), kiểm tra đánh số trang La Mã (`i, ii...`) và Ả Rập (`1, 2...`), xuất bản PDF chuẩn để nộp.
- [ ] Review & merge PR phát hành của TV2 và TV3, sau đó tạo tag kích hoạt phát hành tự động lên **GitHub Releases**:
  ```bash
  git tag -a v1.0.0 -m "Release v1.0.0: Smart Poultry Desktop (Windows/Linux) & Android"
  git push origin v1.0.0
  ```
- [ ] Trực tiếp đóng vai **người dùng cuối** vào trang **GitHub Releases** tải thử file `.AppImage` / `.exe` / `.apk` về chạy kiểm tra trải nghiệm thực tế.

---

## Kết quả cuối & Tiêu chí nghiệm thu
1. **Về Báo cáo chung:** File báo cáo hoàn thiện 100% (không còn khối `@startuml` hay khung vàng placeholder), Mục lục khớp đúng số trang thực tế, xuất được bản PDF rõ nét sẵn sàng nộp.
2. **Về Phát hành sản phẩm (`GitHub Releases`):**
   - Truy cập trực tiếp tại mục **Releases** trên trang chủ repository GitHub (`https://github.com/<owner>/<repo>/releases/latest`) hiển thị đầy đủ bản phát hành **`v1.0.0`** kèm đủ bộ cài cho người dùng cuối tải 1 chạm (Windows `.exe`, Linux `.AppImage`, Android `.apk`).
   - Nghiệm thu thực tế dưới góc nhìn người dùng cuối (tải từ trang Releases về bấm chạy trực tiếp, không qua lệnh code) hoạt động ổn định.
