# 02 — Definition of Done

Agent chỉ được nói "xong", "đã sửa" hoặc "test pass" khi đã chạy lệnh xác minh và thấy kết quả trong phiên hiện tại (skill `verification-before-completion`).

## Điều kiện

- [ ] Đã đọc docs liên quan (AGENTS.md §1).
- [ ] Đã chạy `make lint` và `make test` cho phần bị ảnh hưởng, ghi lệnh và kết quả thật.
- [ ] `scripts/check_standard.sh` pass.
- [ ] Hợp đồng đổi thì đã cập nhật docs (API_CONTRACT, DATA_ARCHITECTURE, spec).
- [ ] Nếu có tạo thêm file mới: đã liệt kê đầy đủ từng file mới tạo và mục đích của nó cho người dùng.
- [ ] Số liệu nêu trong docs (số bảng, số endpoint) đã đối chiếu với code.
- [ ] Không có secret, `.env`, weights, raw dataset trong diff.
- [ ] Phần chưa test hoặc chỉ mock được nêu rõ, không gọi là tích hợp thật.

## Mẫu báo cáo

Dùng mẫu ở `AGENTS.md` §7. Hai mục không được bỏ trống: **Tests executed** (lệnh + kết quả thật) và **Not tested / limitations**.

## Giới hạn hiện biết

- Chưa có CI chạy thật trên repo này (workflow vừa được thêm, chưa được kiểm chứng).
- Flyway và `V1__init_schema.sql` (MySQL 8.4) hiện được kiểm chứng trong `@SpringBootTest` qua H2 (`MODE=MySQL`); cần chạy thêm đối chiếu trên container MySQL 8.4 thật khi test tích hợp. Xem `03_DECISION_STATUS.md`.
