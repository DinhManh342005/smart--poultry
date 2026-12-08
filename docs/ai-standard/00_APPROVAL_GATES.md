# 00 — Approval Gates

Hook thực thi một phần bảng này: `.claude/hooks/guard.sh` (Claude Code) và `.agents/hooks/guard.sh` (Antigravity). Cả hai chỉ là adapter; luật nằm ở `scripts/agent_policy.sh`, sửa luật chỉ ở đó. Phần còn lại dựa vào kỷ luật của agent và review của con người.

Giới hạn: hook Antigravity "fail open" (hook lỗi thì cho qua), và chỉ bắt các tool có tham số `Path`/`CommandLine`. Lệnh shell gián tiếp (script tự ghi file) không bị bắt. CI là lớp bảo vệ cuối cho mọi công cụ.

## A. Agent tự quyết định

- Sửa lỗi cục bộ kèm test, không đổi hợp đồng.
- Thêm test, refactor nhỏ trong một module.
- Sửa typo và docs mô tả, không đổi hành vi.
- Chạy `make lint|format|test`, đọc mọi file.
- Điền báo cáo hoàn thành và checklist PR.

## B. Agent đề xuất, chờ phê duyệt

Hook trả về "hỏi xác nhận" khi sửa các đường dẫn đánh dấu (hook).

- Đổi API contract (`docs/contracts/**`) (hook).
- Migration mới hoặc đổi schema (`db/migration/**`) (hook).
- Thêm hoặc đổi dependency (`pom.xml`, `pyproject.toml`, `package.json`) (hook).
- Đổi DB, engine hoặc migration tool.
- Đổi auth, phân quyền, token lifecycle.
- Thêm ADR hoặc đổi trạng thái DEC (`docs/decisions/**`) (hook).
- Đổi ngưỡng, policy, safe state, enum alert.
- Đổi model AI, dataset, ngưỡng đánh giá.
- Đổi Docker, compose, healthcheck, CI (`infra/**`, `.github/**`) (hook).
- Đổi cấu hình runtime (`application.yml`) (hook).

## C. Agent tuyệt đối không tự làm

Hook chặn các mục có (hook).

- Cho AI Service hoặc agent gọi thiết bị hay actuator thật.
- Bật chế độ AUTOMATIC, hoặc bỏ qua safety validation và hard bounds.
- Hardcode ngưỡng nhiệt/ẩm phổ quát.
- Đánh dấu DEC là APPROVED. Chỉ project owner được chốt.
- Commit hoặc ghi vào `.env`, khóa, token, weights, raw dataset (hook).
- Log mật khẩu hoặc token.
- Bypass authorization.
- Thay persistence bằng in-memory, hoặc inference bằng giá trị cứng, rồi báo là tích hợp thật.
- Báo test đã qua khi chưa chạy.
- Sửa migration đã tồn tại; chỉ thêm `V<n+1>` (hook).
- `ddl-auto` là `update` hoặc `create`, `docker compose down -v` (hook).
- `git push --force`, `--no-verify`, `git reset --hard` (hook).
