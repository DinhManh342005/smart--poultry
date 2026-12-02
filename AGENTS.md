# AGENTS.md — Hướng dẫn làm việc với AI coding agent

File này định nghĩa quy tắc agent phải tuân thủ khi sửa code trong repo `smart-poultry`. Nội dung trích từ và đồng bộ với `docs/` (nguồn sự thật).

## 1. Bắt buộc trước khi viết code

- Đọc [`README.md`](README.md), [`docs/01_PROJECT_BASELINE.md`](docs/01_PROJECT_BASELINE.md), [`docs/00_PROJECT_GUIDE.md`](docs/00_PROJECT_GUIDE.md).
- Đọc spec chuyên môn liên quan ([`docs/specifications/`](docs/specifications/), [`docs/architecture/`](docs/architecture/), [`docs/contracts/`](docs/contracts/)).
- Nếu data/API liên quan: đọc [`docs/architecture/DATA_ARCHITECTURE.md`](docs/architecture/DATA_ARCHITECTURE.md) và [`docs/contracts/api/API_CONTRACT.md`](docs/contracts/api/API_CONTRACT.md).
- Xem source code và tests hiện có. Không triển khai từ mô tả ngắn nếu mâu thuẫn với docs.

## 2. Quy tắc vận hành agent

Phải:
- Tra cứu cấu trúc repo trước khi chỉnh sửa.
- Tái dùng convention và dependencies hiện có.
- Thay đổi nhỏ nhất, nhất quán. Không viết lại file không liên quan.
- Không bịa endpoint, cột, enum hay quy tắc nghiệp vụ.
- Hỏi trước khi thay đổi kiến trúc, authentication, chiến lược DB, hợp đồng API hoặc an toàn điều khiển tự động.
- Không để secret trong source control.
- Thêm/cập nhật test khi thay đổi hành vi.
- Cập nhật docs khi hợp đồng/hành vi thay đổi.
- Báo cáo chính xác đã đổi gì và chưa test gì.

Không được:
- L revendication test đã qua nếu chưa chạy.
- L revendication integration hoạt động khi chỉ mock.
- Thay inference thực bằng hardcode.
- Thay persistence bằng in-memory.
- Bypass authorization để tiện.
- Cho AI gọi trực tiếp thiết bị điều khiển.
- Trình bày dữ liệu mô phỏng/công khai như quan sát trang trại thật.

## 3. Lệnh chuẩn (chạy qua Makefile)

| Mục tiêu | Lệnh | Ý nghĩa |
|---|---|---|
| `make help` | | Liệt kê lệnh |
| `make infra-up` | `docker compose -f infra/compose.yaml up -d` | Khởi động MySQL |
| `make infra-down` | `docker compose -f infra/compose.yaml down` | Dừng MySQL |
| `make backend-lint` | `cd services/backend && ./mvnw ...` | Lint Java (tùy plugin) |
| `make backend-test` | `cd services/backend && ./mvnw test` | Test Backend |
| `make ai-lint` | `cd services/ai && uv run ruff check .` | Lint Python |
| `make ai-format` | `cd services/ai && uv run ruff format .` | Format Python |
| `make ai-test` | `cd services/ai && uv run pytest` | Test AI Service |
| `make web-lint` | `cd apps/web && pnpm exec eslint .` | Lint TS (tùy config) |
| `make web-format` | `cd apps/web && pnpm exec prettier --write .` | Format TS |
| `make web-test` | `cd apps/web && pnpm test` | Test Web |

## 4. Quy ước đặt tên

- Branch: `feature/<module>-<short-name>`, `fix/<module>-<short-name>`, `docs/<topic>`.
- Commit: một thay đổi nhất quán, không trộn refactor lớn với feature.
- Mã định danh: REQ, BR, API, ENT, TC, ADR, TASK (xem [`docs/00_PROJECT_GUIDE.md`](docs/00_PROJECT_GUIDE.md) mục 3).

## 5. Bảo mật

- Không commit `.env`, secret, token, private key, model weights, raw datasets.
- `.env` đã có trong `.gitignore`; chỉ commit `infra/.env.example`.
- Không log mật khẩu/token.

## 6. Báo cáo hoàn thành task

```markdown
## Completed
- ...

## Files changed
- ...

## Requirements addressed
- ...

## Tests executed
- Command:
- Result:

## Not tested / limitations
- ...

## Contract or schema changes
- ...

## Follow-up tasks
- ...
```

## 7. Nguồn sự thật

- [`docs/README.md`](docs/README.md) — index toàn bộ tài liệu.
- [`docs/00_PROJECT_GUIDE.md`](docs/00_PROJECT_GUIDE.md) — quy tắc quản lý tài liệu và mã định danh.
- [`docs/01_SRS_REQUIREMENTS.md`](docs/01_SRS_REQUIREMENTS.md) — yêu cầu chức năng/phi chức năng.
- [`docs/specifications/`](docs/specifications/) — chi tiết từng miền.
- [`docs/contracts/api/API_CONTRACT.md`](docs/contracts/api/API_CONTRACT.md) — hợp đồng API.
- [`docs/decisions/OPEN_DECISIONS.md`](docs/decisions/OPEN_DECISIONS.md) — quyết định còn mở (không tự coi là đã duyệt).