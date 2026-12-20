# AGENTS.md — Hướng dẫn làm việc với AI coding agent

File này định nghĩa quy tắc agent phải tuân thủ khi sửa code trong repo `smart-poultry`. Nội dung trích từ và đồng bộ với `docs/` (nguồn sự thật).

## 0. Chuẩn AI Engineering và thứ tự ưu tiên

- Quy tắc an toàn, approval gates và Definition of Done nằm ở [`docs/ai-standard/`](docs/ai-standard/README.md). Đây là bắt buộc, đọc trước khi làm việc.
- Superpowers skills cung cấp quy trình (brainstorming, plan, TDD, verification, review). Khi xung đột, thứ tự là: `docs/ai-standard/` > `AGENTS.md` và `docs/` > skill.
- Enforcement (dùng chung luật ở `scripts/agent_policy.sh`): hook `.claude/hooks/guard.sh` (Claude Code), hook `.agents/hooks/guard.sh` (Antigravity), `scripts/check_standard.sh` và CI.
- Agent được cấp quyền tự động đọc, sửa file, tạo file mới và chạy lệnh dev; hook chỉ chặn cứng hành động nguy hiểm nhóm C (secret, force-push, xóa volume...). **Mỗi khi tạo thêm file mới, agent bắt buộc báo lại tên file và mục đích từng file cho người dùng.**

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
- Hỏi trước khi thay đổi kiến trúc, authentication, chiến lược DB, hợp đồng API hoặc an toàn điều khiển tự động (chi tiết: nhóm B/C trong [`00_APPROVAL_GATES.md`](docs/ai-standard/00_APPROVAL_GATES.md)).
- ADR "Accepted" chưa có nghĩa DEC đã APPROVED; xem [`03_DECISION_STATUS.md`](docs/ai-standard/03_DECISION_STATUS.md).
- Không để secret trong source control.
- Thêm/cập nhật test khi thay đổi hành vi.
- Cập nhật docs khi hợp đồng/hành vi thay đổi.
- Báo cáo chính xác đã đổi gì và chưa test gì. **Nếu có tạo thêm file mới, bắt buộc liệt kê rõ từng file mới tạo và mục đích của nó.**

Không được:
- Khai báo test đã qua nếu chưa chạy.
- Khai báo integration hoạt động khi chỉ mock.
- Thay inference thực bằng hardcode.
- Thay persistence bằng in-memory.
- Bypass authorization để tiện.
- Cho AI gọi trực tiếp thiết bị điều khiển.
- Trình bày dữ liệu mô phỏng/công khai như quan sát trang trại thật.

## 3. Lệnh chuẩn (chạy qua Makefile)

| Mục tiêu | Lệnh | Ý nghĩa |
|---|---|---|
| `make help` | | Liệt kê lệnh |
| `make infra-up` | `docker compose -f infra/compose.yaml up -d mysql` | Khởi động MySQL |
| `make infra-down` | `docker compose -f infra/compose.yaml down` | Dừng stack |
| `make backend-lint` | `cd services/backend && ./mvnw -B validate` | Validate format Java |
| `make backend-format` | `cd services/backend && ./mvnw spring-javaformat:apply` | Format Java |
| `make backend-test` | `cd services/backend && ./mvnw -B test` | Test Backend |
| `make ai-lint` | `cd services/ai && uv run ruff check .` | Lint Python |
| `make ai-format` | `cd services/ai && uv run ruff format .` | Format Python |
| `make ai-test` | `cd services/ai && uv run pytest` | Test AI Service |
| `make web-lint` | `cd apps/web && npm run lint` | Lint TS |
| `make web-format` | `cd apps/web && npm run format` | Format TS |
| `make web-test` | `cd apps/web && npm test` | Test Web |

## 4. Quy ước lập trình

Chi tiết theo từng thành phần:
- Backend: [BACKEND_SPECIFICATION.md](docs/specifications/backend/BACKEND_SPECIFICATION.md) mục "Quy ước lập trình — Java / Spring Boot".
- AI: [AI_SPECIFICATION.md](docs/specifications/ai/AI_SPECIFICATION.md) mục "Quy ước lập trình — Python / FastAPI".
- Frontend: [FRONTEND_SPECIFICATION.md](docs/specifications/frontend/FRONTEND_SPECIFICATION.md) mục "Quy ước lập trình — React / TypeScript".
- **Đồng bộ giao diện đa nền tảng (Web / Desktop Electron / Android — BẮT BUỘC):** Trước khi tạo hoặc sửa bất kỳ giao diện nào trong `apps/web/`, `apps/desktop/` hoặc `apps/android/`, agent bắt buộc đọc [`.agents/skills/smart-poultry-glass-ui/SKILL.md`](.agents/skills/smart-poultry-glass-ui/SKILL.md) và đối chiếu `apps/web/src/index.css` + `apps/web/src/api/labels.ts` để đảm bảo cả 3 nền tảng dùng chung 1 Design System (Spatial Glassmorphism Light/Dark).
- IoT/firmware: [IOT_AND_CONTROL_SPECIFICATION.md](docs/specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md) mục "Quy ước lập trình — Firmware ESP32 / Simulator".

## 5. Quy ước đặt tên & Kỷ luật Repo (BẮT BUỘC — chặn cứng ở `scripts/check_standard.sh` & CI)

- Branch: `feature/<module>-<short-name>`, `fix/<module>-<short-name>`, `docs/<topic>`. Không làm việc trực tiếp trên `main` khi mở tính năng mới.
- Commit: một thay đổi nhất quán, không trộn refactor lớn với feature.
- Mã định danh: REQ, BR, API, ENT, TC, ADR, TASK (xem [`docs/00_PROJECT_GUIDE.md`](docs/00_PROJECT_GUIDE.md) mục 3).
- **Quy tắc ADR ↔ DEC**: Mọi file `docs/decisions/ADR-XXX-*.md` trong khoảng `001..020` **phải khớp 1-1** với `DEC-XXX` trong [`docs/decisions/OPEN_DECISIONS.md`](docs/decisions/OPEN_DECISIONS.md) và **không được trùng số hiệu** (nếu bổ sung cho quyết định đã có ADR thì thêm mục `Addendum` vào file cũ; quyết định ngoài bảng 20 DEC dùng `ADR-021+`).
- **Chuẩn Package Manager & Artifact**: `apps/web/` chỉ dùng **`npm` + `package-lock.json`** (cấm thêm `pnpm-lock.yaml` / `yarn.lock`); `services/ai/` chỉ dùng `uv` + `uv.lock` (cấm commit `*.egg-info/`).
- **Cross-platform**: Cấm hardcode đường dẫn máy cá nhân hoặc Windows (`C:/Program Files/...`, `/home/...`, `/Users/...`) vào `.agents/hooks.json`, `.claude/settings.json`, `Makefile`, `infra/compose.yaml`.
- **Cổng kiểm tra bắt buộc**: Trước khi commit/mở PR, bắt buộc chạy `bash scripts/check_standard.sh` đạt `OK` (exit 0).

## 6. Bảo mật

- Không commit `.env`, secret, token, private key, model weights, raw datasets.
- `.env` đã có trong `.gitignore`; chỉ commit `infra/.env.example`.
- Không log mật khẩu/token.

## 7. Báo cáo hoàn thành task

```markdown
## Completed
- ...

## Files changed
- Modified: ...
- New files created (bắt buộc nêu rõ mục đích từng file): ...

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

## 8. Nguồn sự thật

- [`docs/README.md`](docs/README.md) — index toàn bộ tài liệu.
- [`docs/00_PROJECT_GUIDE.md`](docs/00_PROJECT_GUIDE.md) — quy tắc quản lý tài liệu và mã định danh.
- [`docs/01_SRS_REQUIREMENTS.md`](docs/01_SRS_REQUIREMENTS.md) — yêu cầu chức năng/phi chức năng.
- [`docs/specifications/`](docs/specifications/) — chi tiết từng miền.
- [`docs/contracts/api/API_CONTRACT.md`](docs/contracts/api/API_CONTRACT.md) — hợp đồng API.
- [`docs/decisions/OPEN_DECISIONS.md`](docs/decisions/OPEN_DECISIONS.md) — quyết định còn mở (không tự coi là đã duyệt).