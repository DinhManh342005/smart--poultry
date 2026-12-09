# 00 — Approval Gates

Hook thực thi tự động qua `.claude/hooks/guard.sh` (Claude Code) và `.agents/hooks/guard.sh` (Antigravity), gọi chung luật ở `scripts/agent_policy.sh`.

Chế độ vận hành hiện tại ưu tiên **không chặn luồng code**: agent được tự do đọc, sửa file, tạo file mới và chạy lệnh phát triển; hook chỉ chặn cứng các thao tác lộ secret hoặc phá hủy dữ liệu/lịch sử Git.

## A. Agent được tự thực hiện (hook `allow` tự động)

- Đọc, tìm kiếm mọi file trong repository.
- Chỉnh sửa code, test, cấu hình, migration, dependency và tài liệu liên quan đến task.
- Chạy lệnh build, lint, format, test, cài đặt thư viện và các lệnh Git thông thường.
- **Tạo thêm file mới:** được phép tạo trực tiếp không cần chặn popup, **nhưng BẮT BUỘC phải báo lại danh sách tất cả file mới tạo kèm mục đích của từng file** trong phản hồi cho người dùng.

## B. Quy tắc báo cáo bắt buộc khi làm việc

- **Mỗi khi tạo thêm file mới:** phải liệt kê rõ đường dẫn file mới và mục đích của file đó cho người dùng.
- Khi thay đổi hợp đồng API, schema DB hoặc kiến trúc: cập nhật đồng bộ tài liệu liên quan và nêu rõ trong báo cáo hoàn thành.

## C. Agent tuyệt đối không tự làm (hook `deny` chặn cứng những mục có dấu `(hook)`)

- Ghi hoặc `git add` file secret/khóa bí mật: `.env` (trừ `.env.example`), `*.pem`, `*.key`, `id_rsa*`, `*.p12`, `*.jks` (hook).
- Lệnh phá hủy lịch sử Git hoặc dữ liệu: `git push --force`, `git reset --hard`, `--no-verify`, `docker compose down -v`, `docker volume rm/prune`, `rm -rf /|~|$HOME` (hook).
- Cho AI Service hoặc agent gọi trực tiếp thiết bị hay actuator thật.
- Bật chế độ AUTOMATIC khi chưa chốt safe state (`DEC-015`), hoặc bỏ qua safety validation / hard bounds.
- Hardcode ngưỡng nhiệt/ẩm phổ quát hoặc đánh dấu `DEC` là `APPROVED` khi chưa có xác nhận của project owner.
- Log mật khẩu/token, bypass authorization, hoặc báo test đã pass khi chưa chạy thật.
