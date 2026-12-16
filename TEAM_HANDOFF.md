# Team Handoff — Smart Poultry

**Cập nhật:** 2026-12-16  
**Hiện trạng:** Toàn bộ nền tảng v1 (Backend Spring Boot + MySQL (29 tables, Flyway V1/V2) + AI FastAPI + Web React UI + Backblaze B2 presigned media + Docker Compose) đã tích hợp và chạy đồng bộ trên `main`.

> **Nhiệm vụ chi tiết Phase 2 từng thành viên:** xem tại [docs/tasks/README.md](docs/tasks/README.md)  
> - TV1 (Mạnh): [docs/tasks/phase-2/tv1-manh.md](docs/tasks/phase-2/tv1-manh.md)  
> - TV2 (Đạt): [docs/tasks/phase-2/tv2-dat.md](docs/tasks/phase-2/tv2-dat.md)  
> - TV3 (Thiều): [docs/tasks/phase-2/tv3-thieu.md](docs/tasks/phase-2/tv3-thieu.md)

---

## 1. Cấu trúc dịch vụ & cổng chuẩn

| Thành phần | Thư mục | Cổng local | Health endpoint |
|---|---|---|---|
| **Web Frontend** (React + TS + Nginx) | `apps/web/` | `5173` | `http://localhost:5173` |
| **Backend Core** (Spring Boot 3.4, Java 21) | `services/backend/` | `8080` | `http://localhost:8080/api/v1/health` |
| **AI Service** (FastAPI, Python 3.12+, uv) | `services/ai/` | `8001` | `http://localhost:8001/internal/v1/health` |
| **MySQL 8.4** | `infra/compose.yaml` | `3306` | Docker healthcheck |
| **IoT / Wokwi / Simulator** | `iot/` | — | Gửi tới Backend `/api/v1/iot/telemetry` |

---

## 2. Khởi chạy nhanh cho mọi thành viên

### Cách A — Chạy 100% Local (không cần tài khoản Backblaze B2)
```bash
cp infra/.env.example infra/.env
# Đảm bảo MEDIA_STORAGE_TYPE=local trong infra/.env
make up
```
- Mở Web tại `http://localhost:5173` (Nginx tự proxy `/api` → `backend:8080`).
- Tài khoản dev mặc định (khi `DEV_SEED_ACCOUNTS_ENABLED=true`): `admin`/`admin` (hoặc `BOOTSTRAP_ADMIN_PASSWORD` trong `infra/.env`), `manager`/`manager`, `staff`/`staff`.
- Khi nghỉ chạy `make down` (**không** dùng `-v` nếu muốn giữ dữ liệu MySQL).

### Cách B — Chạy kết nối Backblaze B2 (`MEDIA_STORAGE_TYPE=s3`)
1. Xin TV1 cấp **Application Key giới hạn đúng 1 bucket** (không dùng/chia sẻ Master Key, không commit vào Git).
2. Điền `MEDIA_STORAGE_TYPE=s3` và các biến `S3_*` trong `infra/.env`, sau đó `make up`.
3. Luồng upload 3 bước (Web UI tự động xử lý, fallback local nếu backend chạy `local`):
   - `POST /api/v1/media/upload-ticket` → nhận `{ mediaId, uploadUrl, requiredHeaders }`.
   - `PUT` trực tiếp lên `uploadUrl` (Backblaze B2).
   - `POST /api/v1/media/{mediaId}/complete` → Backend kiểm tra `HeadObject` và chuyển `PENDING → READY`.
   - Xem lại qua `GET /api/v1/media/{mediaId}/content` (`302 Found` sang presigned GET).
4. Nếu thêm origin mới (ví dụ domain ngrok), cập nhật [infra/b2-cors-rules.json](infra/b2-cors-rules.json) và chạy `./scripts/b2_apply_cors.sh`.

### Cách C — Shared Integration qua ngrok (khi host bật tunnel)
- **Base API URL:** `https://growing-cost-radial.ngrok-free.dev/api/v1`
- **Swagger UI:** `https://growing-cost-radial.ngrok-free.dev/swagger-ui/index.html`
- **Header bắt buộc cho mọi client (Web / IoT / ESP32):**
  ```text
  ngrok-skip-browser-warning: true
  ```

---

## 3. Điểm ghép nối liên thành phần (Contracts)

| Từ | Đến | Contract | Endpoint |
|---|---|---|---|
| Web (`apps/web`) | Backend (`services/backend`) | REST API | `/api/v1/*` ([API_CONTRACT.md](docs/contracts/api/API_CONTRACT.md)) |
| IoT (`iot/`) | Backend | Telemetry | `POST /api/v1/iot/telemetry` ([TELEMETRY_CONTRACT.md](docs/contracts/iot/TELEMETRY_CONTRACT.md)) |
| Backend | IoT | Command & ACK | `GET /api/v1/devices/{id}/commands/pending`, `POST .../ack` ([COMMAND_CONTRACT.md](docs/contracts/iot/COMMAND_CONTRACT.md)) |
| Backend | AI (`services/ai`) | Vision / TS / Risk | `POST /internal/v1/vision/detect`, `/timeseries/anomaly`, `/timeseries/forecast`, `/risk/evaluate` (header `X-AI-Internal-Token`) |

---

## 4. Quality Gates bắt buộc trước khi mở PR

```bash
make backend-lint && make backend-test
make ai-lint && make ai-test
make web-lint && make web-test
bash scripts/check_standard.sh
```

Tài liệu gốc: [docs/README.md](docs/README.md) · [docs/decisions/OPEN_DECISIONS.md](docs/decisions/OPEN_DECISIONS.md) · [docs/ai-standard/03_DECISION_STATUS.md](docs/ai-standard/03_DECISION_STATUS.md)
