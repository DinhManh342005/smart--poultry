# 📘 DOC-00 — Project Documentation Guide

## 🎯 1. Mục đích

Định nghĩa cách sử dụng bộ tài liệu để con người và AI agent có cùng cách hiểu. Tài liệu này không thay thế đặc tả tổng thể hoặc các đặc tả chuyên môn.

---

## ⚖️ 2. Quy tắc bắt buộc

| # | Quy tắc |
|---|---------|
| 1️⃣ | Đọc [`README.md`](README.md), đặc tả tổng thể và các tài liệu liên quan trước khi sửa code. |
| 2️⃣ | Không tự mở rộng phạm vi, thêm module, thay công nghệ nền tảng hoặc đổi hợp đồng API nếu chưa được duyệt. |
| 3️⃣ | Không coi dữ liệu giả lập là dữ liệu thực. |
| 4️⃣ | Không coi kết quả AI là kết luận y tế/thú y. |
| 5️⃣ | Không cho AI Service gửi lệnh trực tiếp tới thiết bị. |
| 6️⃣ | Không bỏ qua kiểm tra an toàn của chế độ Automatic. |
| 7️⃣ | Không xóa hoặc đổi tên API/schema đang được sử dụng mà không đánh giá tương thích. |
| 8️⃣ | Không đánh dấu task hoàn thành chỉ vì code compile; phải có test hoặc bằng chứng phù hợp. |

---

## 🏷️ 3. Mã định danh

| Loại | Prefix | Ví dụ |
|------|--------|-------|
| Requirement | `REQ` | `REQ-FLOCK-001` |
| Business rule | `BR` | `BR-CTRL-001` |
| API | `API` | `API-IOT-001` |
| Database entity | `ENT` | `ENT-FLOCK` |
| Test case | `TC` | `TC-CTRL-001` |
| Architecture decision | `ADR` | `ADR-001` |
| Task | `TASK` | `TASK-BE-001` |

> ⚠️ Mã đã được sử dụng không được tái sử dụng cho ý nghĩa khác.

---

## 🔄 4. Quy trình thay đổi

1. Mô tả vấn đề hoặc nhu cầu.
2. Xác định tài liệu, requirement, API, bảng dữ liệu và test bị ảnh hưởng.
3. Đề xuất thay đổi và nêu tác động tương thích.
4. Người phụ trách dự án duyệt.
5. Cập nhật tài liệu.
6. Triển khai code.
7. Chạy test và cập nhật bằng chứng nghiệm thu.

---

## 📊 5. Quy ước trạng thái

| Trạng thái | Ý nghĩa |
|------------|---------|
| `Draft` | đang soạn, chưa được duyệt. |
| `Proposed` | có đề xuất nhưng cần xác nhận. |
| `Approved` | đã chốt để triển khai. |
| `Implemented` | đã có code. |
| `Verified` | đã kiểm thử đạt. |
| `Deprecated` | không còn áp dụng. |

---

## 🛑 6. Quy tắc xử lý thiếu thông tin

Khi gặp `TBD`:

- ✅ Nếu không ảnh hưởng thiết kế, có thể tiếp tục phần độc lập và ghi rõ giả định.
- 🛑 Nếu ảnh hưởng schema, bảo mật, API, dữ liệu huấn luyện, điều khiển tự động hoặc an toàn, phải dừng phần phụ thuộc và hỏi người phụ trách.
- 🚫 Không tự điền ngưỡng thú y, liều thuốc, vaccine hoặc quy trình điều trị.

---

## ✅ 7. Bằng chứng triển khai

Mỗi task hoàn thành cần ghi:

- File thay đổi.
- Requirement được đáp ứng.
- API/schema bị ảnh hưởng.
- Lệnh build/test đã chạy.
- Kết quả test.
- Giới hạn còn tồn tại.
- Ảnh chụp/log nếu là chức năng UI hoặc IoT simulation.

---

## 🔗 8. Nguyên tắc tài liệu và code

> Tài liệu mô tả hành vi mong muốn; code là hiện trạng thực thi. Nếu code và tài liệu khác nhau, không tự giả định bên nào đúng. Xác định thay đổi được duyệt hay bug, sau đó cập nhật phía còn lại.
