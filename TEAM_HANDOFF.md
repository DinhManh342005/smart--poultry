# Team Handoff — Smart Poultry

**Cập nhật:** 2026-12-27  
**Hiện trạng:** Toàn bộ hệ thống **Smart Poultry v1.0** đã tích hợp đồng bộ trên `main` gồm: Backend Spring Boot + MySQL (29 tables, Flyway V1/V2) + AI Service FastAPI (`YOLO11s` fine-tune đa chuồng + `Chronos-Bolt`) + **3 ứng dụng khách** (Web React, Desktop Electron, Android Kotlin/Compose) + IoT ESP32/Wokwi (`FAN` + `HEATER` + LCD 20×4 I2C) + Docker Compose.

> **Tổng hợp tiến độ & nhiệm vụ từng thành viên:** xem tại [docs/tasks/README.md](docs/tasks/README.md)  
> - TV1 (Mạnh): [docs/tasks/phase-3/tv1-manh.md](docs/tasks/phase-3/tv1-manh.md)  
> - TV2 (Đạt): [docs/tasks/phase-3/tv2.md](docs/tasks/phase-3/tv2.md)  
> - TV3 (Thiều): [docs/tasks/phase-3/tv3.md](docs/tasks/phase-3/tv3.md)

---

## 1. Cấu trúc dịch vụ & cổng chuẩn

| Thành phần | Thư mục | Cổng local | Health / Điểm vào |
|---|---|---|---|
| **Web Frontend** (React 18 + TS + Nginx) | `apps/web/` | `5173` | `http://localhost:5173` |
| **Desktop App** (Electron bọc Web UI) | `apps/desktop/` | — | `make desktop-run` (mặc định nối `:8080`) |
| **Android App** (Kotlin + Compose) | `apps/android/` | — | Emulator nối `http://10.0.2.2:8080/api/v1` |
| **Backend Core** (Spring Boot 3.4, Java 21) | `services/backend/` | `8080` | `http://localhost:8080/api/v1/health/ready` |
| **AI Service** (FastAPI, Python 3.12+, uv) | `services/ai/` | `8001` | `http://localhost:8001/internal/v1/health/ready` |
| **MySQL 8.4** | `infra/compose.yaml` | `3306` | Docker healthcheck |
| **IoT / Wokwi / Simulator** | `iot/` | — | `POST /api/v1/iot/telemetry` (`X-Device-Token`) |

---

## 2. Khởi chạy nhanh cho mọi thành viên

### Cách A — Chạy 100% Local bằng Docker Compose (khuyến nghị)
```bash
cp infra/.env.example infra/.env
# Đảm bảo MEDIA_STORAGE_TYPE=local trong infra/.env
make up
```
- Mở Web tại `http://localhost:5173` (Nginx tự proxy `/api` → `backend:8080`).
- Tài khoản dev mặc định (khi `DEV_SEED_ACCOUNTS_ENABLED=true`): `admin` (mật khẩu từ `BOOTSTRAP_ADMIN_PASSWORD` trong `infra/.env`), `manager`/`manager`, `staff`/`staff`.
- Model AI `.pt` không commit vào Git: container `ai` tự tìm `services/ai/artifacts/models/chicken_yolov11s_finetuned.pt` (nhận từ TV1 nếu muốn chạy bản fine-tune `mAP@0.5 = 0.9537`), nếu chưa có sẽ tự tải `chicken_yolov11s.pt` từ Hugging Face Hub (`AUTO_DOWNLOAD_MODELS=true`).
- Khi nghỉ chạy `make down` (**không** dùng `-v` nếu muốn giữ dữ liệu MySQL).

### Cách B — Chạy kết nối Backblaze B2 (`MEDIA_STORAGE_TYPE=s3`)
1. Dùng **Application Key giới hạn đúng 1 bucket** (không dùng/chia sẻ Master Key, không commit vào Git).
2. Điền `MEDIA_STORAGE_TYPE=s3` và các biến `S3_*` trong `infra/.env`, sau đó `make up`.
3. Luồng upload 3 bước (Web UI tự xử lý): `POST /media/upload-ticket` → `PUT` trực tiếp lên B2 → `POST /media/{id}/complete` → xem qua `GET /media/{id}/content` (`302` presigned GET).
4. Nếu thêm origin mới, cập nhật [infra/b2-cors-rules.json](infra/b2-cors-rules.json) và chạy `./scripts/b2_apply_cors.sh`.

### Cách C — Mở Tunnel cho Wokwi / Android thật
Xem hướng dẫn miễn phí không cần tài khoản tại [docs/operations/FREE_IOT_TUNNEL_GUIDE.md](docs/operations/FREE_IOT_TUNNEL_GUIDE.md) (`cloudflared tunnel --url http://localhost:8080`).

---

## 3. Điểm ghép nối liên thành phần (Contracts)

| Từ | Đến | Contract | Endpoint chính |
|---|---|---|---|
| Web / Desktop / Android | Backend | REST API | `/api/v1/*`, `/api/v1/simulation/clock` ([API_CONTRACT.md](docs/contracts/api/API_CONTRACT.md)) |
| IoT (`iot/`) | Backend | Telemetry | `POST /api/v1/iot/telemetry` ([TELEMETRY_CONTRACT.md](docs/contracts/iot/TELEMETRY_CONTRACT.md)) |
| Backend | IoT | Command & ACK | `GET /api/v1/devices/{id}/commands/pending`, `POST .../ack` ([COMMAND_CONTRACT.md](docs/contracts/iot/COMMAND_CONTRACT.md)) |
| Backend | AI (`services/ai`) | Vision / TS / Risk | `POST /internal/v1/vision/detect`, `/timeseries/anomaly`, `/timeseries/forecast`, `/risk/evaluate` (`X-AI-Internal-Token`) |

---

## 4. Quality Gates bắt buộc trước khi mở PR

```bash
make backend-lint && make backend-test
make ai-lint && make ai-test
cd apps/web && npm run lint && NODE_OPTIONS="--no-experimental-webstorage" npm test && npm run build
cd apps/desktop && npm run lint && npm test
NO_PROXY="127.0.0.1,localhost" python3 iot/simulator/test_simulator.py
bash scripts/check_standard.sh
```

Tài liệu gốc: [docs/README.md](docs/README.md) · [docs/decisions/OPEN_DECISIONS.md](docs/decisions/OPEN_DECISIONS.md) · [docs/ai-standard/03_DECISION_STATUS.md](docs/ai-standard/03_DECISION_STATUS.md) · [docs/quality/E2E_VERIFICATION_REPORT.md](docs/quality/E2E_VERIFICATION_REPORT.md)
