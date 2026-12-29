# Smart Poultry — Hệ thống Giám sát & Quản lý Chuồng Gà Thông minh tích hợp IoT & AI

[![Java 21](https://img.shields.io/badge/Java-21-007396?logo=openjdk&logoColor=white)](services/backend)
[![Spring Boot 3.4](https://img.shields.io/badge/Spring%20Boot-3.4-6DB33F?logo=springboot&logoColor=white)](services/backend)
[![Python FastAPI](https://img.shields.io/badge/FastAPI-AI%20Service-009688?logo=fastapi&logoColor=white)](services/ai)
[![React 18 + TS](https://img.shields.io/badge/React%2018-TypeScript-61DAFB?logo=react&logoColor=black)](apps/web)
[![Electron](https://img.shields.io/badge/Desktop-Electron-47848F?logo=electron&logoColor=white)](apps/desktop)
[![Android Kotlin](https://img.shields.io/badge/Android-Jetpack%20Compose-3DDC84?logo=android&logoColor=white)](apps/android)
[![ESP32 Wokwi](https://img.shields.io/badge/IoT-ESP32%20%2F%20Wokwi-E7352C?logo=espressif&logoColor=white)](iot)
[![MySQL 8.4](https://img.shields.io/badge/MySQL-8.4%20%2B%20Flyway-4479A1?logo=mysql&logoColor=white)](infra/compose.yaml)

**Smart Poultry** là nền tảng monorepo hoàn chỉnh cho trang trại gà thịt thông minh: thu thập vi khí hậu đa vùng thời gian thực từ **ESP32/Wokwi**, phân tích hình ảnh đàn gà và chuỗi thời gian bằng **AI (`YOLO11s` fine-tune đa chuồng + `Chronos-Bolt`)**, hỗ trợ điều khiển thiết bị an toàn **3 chế độ (`MANUAL` / `AI_ASSISTED` / `AUTOMATIC`)**, và vận hành đồng bộ trên **3 ứng dụng khách (Web · Desktop Electron · Android Kotlin)**.

> **Điểm vào tài liệu chuẩn:** [docs/README.md](docs/README.md) · [Báo cáo đánh giá AI](docs/specifications/ai/AI_EVALUATION_REPORT.md) · [Biên bản nghiệm thu E2E](docs/quality/E2E_VERIFICATION_REPORT.md) · [Hợp đồng API](docs/contracts/api/API_CONTRACT.md)

---

## Tải ứng dụng cho người dùng cuối (Downloads)

Không cần cài đặt Node.js, Android Studio hay chạy mã nguồn — tải trực tiếp bộ cài đặt mới nhất tại trang **[GitHub Releases (Latest)](https://github.com/DinhManh342005/smart--poultry/releases/latest)**:

| Nền tảng | Tệp tải về trong mục **Assets** | Cách chạy nhanh |
|---|---|---|
| **Windows (Cài đặt)** | `Smart-Poultry-Desktop-Windows-Setup-*.exe` | Nháy đúp cài đặt (tự tạo shortcut Desktop) và mở ứng dụng |
| **Windows (Portable)** | `Smart-Poultry-Desktop-Windows-Portable-*.exe` | Nháy đúp chạy thẳng ngay không cần cài đặt |
| **Linux (Ubuntu/Debian)** | `Smart-Poultry-Desktop-Linux-*.deb` | Nháy đúp cài đặt qua App Center rồi mở trực tiếp từ Menu ứng dụng |
| **Android (8.0+)** | `Smart-Poultry-Android-*.apk` | Cài tệp `.apk` lên điện thoại Android hoặc Emulator |

- **Kết nối máy chủ Backend:** Trên **Desktop**, mặc định trỏ về `http://localhost:8080/api/v1` (nhấn `Ctrl+,` để đổi sang IP LAN hoặc Cloudflare Tunnel); trên **Android**, chọn nhanh chip **Emulator** / **LAN Wi-Fi** / **Tunnel HTTPS** ngay ở màn hình Đăng nhập.

---

## Kiến trúc tổng thể

```text
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  3 Ứng dụng khách đồng bộ giao diện (Clean AgriTech Glassmorphism)      │
 │   • Web App (React 18 + TS)       :5173                                 │
 │   • Desktop App (Electron)        System Tray + OS CRITICAL Alert       │
 │   • Android App (Kotlin/Compose)  API 26–35 · Encrypted JWT             │
 └───────────────────────────────┬─────────────────────────────────────────┘
                                 │ REST API (/api/v1/*) + JWT RBAC
                                 ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  Backend Core — Spring Boot 3.4 Modular Monolith (:8080)                │
 │   • Identity/RBAC (ADMIN/MANAGER/STAFF) · Farm/House/Flock/Care         │
 │   • Telemetry Ingestion · Alert Engine · Control Policy & Safe-State    │
 │   • Simulation Clock (DEC-011) · Audit Logs · Media Presigned/Local     │
 └───────────┬───────────────────────────┬────────────────────────┬────────┘
             │ JDBC (Flyway, 29 bảng)    │ HTTP Internal Token    │ HTTP + X-Device-Token
             ▼                           ▼                        ▼
   ┌───────────────────┐     ┌───────────────────────┐   ┌─────────────────────────┐
   │    MySQL 8.4      │     │  AI Service (:8001)   │   │  IoT ESP32 / Wokwi      │
   │  (:3306)          │     │  FastAPI (Python/uv)  │   │  • 2 Zone DHT22 + MQ2   │
   │  + Backblaze B2   │     │  • YOLO11s + DBSCAN   │   │  • FAN (GPIO26)         │
   │    hoặc Local     │     │  • Chronos-Bolt-Tiny  │   │  • HEATER (GPIO27)      │
   └───────────────────┘     │  • Anomaly & Risk     │   │  • LCD 20×4 I2C         │
                             └───────────────────────┘   │  • CLI Simulator        │
                                                         └─────────────────────────┘
```

---

## Tính năng nổi bật

- **Đa nền tảng đồng bộ (`DEC-017`):**
  - **Web (`apps/web`):** 13 màn hình vận hành, giao diện **Glassmorphism Light/Dark**, silent auto-refresh dữ liệu thực, tìm kiếm nhanh `Ctrl+K`.
  - **Desktop (`apps/desktop`):** Electron bọc bản build Web UI, đổi `API_BASE_URL` linh hoạt, thu nhỏ xuống **System Tray**, bắn **Native OS Notification** khi có cảnh báo `CRITICAL`, tự né cổng bị Chromium chặn.
  - **Android (`apps/android`):** Viết native bằng **Kotlin + Jetpack Compose + Material 3**, lưu JWT bằng `EncryptedSharedPreferences`, đồng bộ đầy đủ Dashboard, IoT theo Zone, Cảnh báo, Điều khiển và Camera AI.
- **AI thực nghiệm định lượng (`DEC-012`, `DEC-016`):**
  - **Thị giác máy (`YOLO11s` fine-tune đa chuồng):** Huấn luyện trên 4.327 ảnh sạch từ 3 nguồn chuồng khác nhau, đạt **`mAP@0.5 = 0.9537`**, đếm gà theo khung hình, phân bổ 3 vùng (Trái/Giữa/Phải) và phát hiện tụ đàn bằng **DBSCAN** (`eps_norm=0.10`, `min_samples=4`).
  - **Chuỗi thời gian & Rủi ro:** Dự báo nhiệt độ/độ ẩm 10 phút với **`Amazon Chronos-Bolt-Tiny`** (`TEMP MAE = 0.198°C`, `HUM MAE = 0.706%`), phát hiện bất thường Statistical/RoC Ensemble (`14/14` sự cố), đánh giá rủi ro dùng ngưỡng động theo từng chuồng (`house_thresholds`).
- **IoT & Điều khiển an toàn 3 chế độ (`DEC-011`, `DEC-015`):**
  - Hỗ trợ đầy đủ **`MANUAL`**, **`AI_ASSISTED`** (con người duyệt đề xuất) và **`AUTOMATIC`** (chỉ chạy khi có `control_policy` đang bật, cảm biến `GOOD`, tôn trọng giới hạn cứng, hysteresis, cooldown và ghi đủ `audit_logs`).
  - **Khóa chéo nhiệt 2 chiều** Quạt (`GPIO26`) ↔ Đèn sưởi (`GPIO27`), bảng **Safe-State Matrix** (`watchdog 90s`, `sensor-fault 3 chu kỳ` → quạt duy trì `50%`, bắt buộc tắt đèn sưởi), hiển thị trực tiếp trên **LCD 20×4 I2C** ở Wokwi và hỗ trợ **Simulation Clock** (`GET/PUT /api/v1/simulation/clock`).
  - **Nguyên tắc cứng:** AI Service **không bao giờ** gọi trực tiếp thiết bị chấp hành; mọi lệnh đều đi qua Backend kiểm tra an toàn.
- **Bảo mật & phân quyền (`DEC-002`, `DEC-007`, `DEC-020`):**
  - JWT stateless + `revoked_tokens`, auto-logout khi `401`, phân quyền 3 vai trò (`ADMIN`, `FARM_MANAGER`, `STAFF` bị khóa phạm vi theo `user_house_assignments`), xác thực thiết bị bằng `X-Device-Token` và AI nội bộ bằng `X-AI-Internal-Token`.

---

## Cấu trúc dự án

| Thành phần | Đường dẫn | Công nghệ & Vai trò | Tài liệu chi tiết |
|---|---|---|---|
| **Backend Core** | [`services/backend/`](services/backend) | Java 21 · Spring Boot 3.4 · MySQL 8.4 · Flyway (29 bảng) | [BACKEND_SPECIFICATION.md](docs/specifications/backend/BACKEND_SPECIFICATION.md) |
| **AI Service** | [`services/ai/`](services/ai) | Python 3.12+ · FastAPI · `uv` · YOLO11s · Chronos-Bolt | [services/ai/README.md](services/ai/README.md) · [AI_EVALUATION_REPORT.md](docs/specifications/ai/AI_EVALUATION_REPORT.md) |
| **Web App** | [`apps/web/`](apps/web) | React 18 · TypeScript · Vite · Tailwind CSS · Nginx | [FRONTEND_SPECIFICATION.md](docs/specifications/frontend/FRONTEND_SPECIFICATION.md) |
| **Desktop App** | [`apps/desktop/`](apps/desktop) | Electron · System Tray · Native Notification · NSIS/AppImage | [apps/desktop/README.md](apps/desktop/README.md) |
| **Android App** | [`apps/android/`](apps/android) | Kotlin · Jetpack Compose · Material 3 · Gradle 8.9 | [apps/android/README.md](apps/android/README.md) |
| **IoT & Simulator** | [`iot/`](iot) | ESP32/Wokwi (`DHT22`, `MQ2`, `FAN`, `HEATER`, `LCD 20×4`) · Python CLI | [iot/README.md](iot/README.md) · [FREE_IOT_TUNNEL_GUIDE.md](docs/operations/FREE_IOT_TUNNEL_GUIDE.md) |
| **Hạ tầng** | [`infra/`](infra) | Docker Compose · Backblaze B2 / Local media storage | [docs/operations/DOCKER.md](docs/operations/DOCKER.md) |
| **Tài liệu & Quy chuẩn** | [`docs/`](docs) | SRS, Kiến trúc, API/IoT Contracts, 20/20 DEC, 7 ADR, E2E | [docs/README.md](docs/README.md) · [docs/tasks/README.md](docs/tasks/README.md) |

---

## Khởi chạy nhanh bằng Docker (Khuyến nghị)

Chỉ cần cài sẵn **Docker** và **Docker Compose** (không cần cài Java/Node/Python trên máy host).

```bash
# 1. Tạo file môi trường cục bộ (không commit infra/.env vào Git)
cp infra/.env.example infra/.env

# 2. Build image và khởi chạy toàn bộ stack (MySQL + Backend + AI + Web)
make up

# 3. Kiểm tra trạng thái container
make ps
```

Sau khi các container ở trạng thái `healthy`:
- **Web App:** `http://localhost:5173`
- **Backend Readiness:** `http://localhost:8080/api/v1/health/ready`
- **AI Service Readiness:** `http://localhost:8001/internal/v1/health/ready`
- **MySQL 8.4:** `localhost:3306`

**Tài khoản dev mặc định** (khi `DEV_SEED_ACCOUNTS_ENABLED=true` trong `infra/.env`):
- `admin` — mật khẩu lấy theo `BOOTSTRAP_ADMIN_PASSWORD` trong `infra/.env` (mặc định `change_me_admin_local`)
- `manager` / `manager` (`FARM_MANAGER`)
- `staff` / `staff` (`STAFF` — chỉ xem chuồng được gán)

> **Lưu ý về file model `.pt`:** File trọng số không được commit vào Git. Container `ai` sẽ ưu tiên dùng `services/ai/artifacts/models/chicken_yolov11s_finetuned.pt` nếu có trên máy; nếu chưa có sẽ tự động tải `chicken_yolov11s.pt` từ Hugging Face Hub (`AUTO_DOWNLOAD_MODELS=true`). Chi tiết tại [docs/operations/DOCKER.md](docs/operations/DOCKER.md).

```bash
# Dừng hệ thống (giữ lại dữ liệu MySQL)
make down

# Xem log realtime
make logs
```

---

## Chạy các nền tảng & công cụ mở rộng

```bash
# Phát triển cục bộ từng service (chỉ bật MySQL bằng Docker)
make infra-up
make backend-run      # :8080
make ai-run           # :8001
make web-run          # :5173

# Ứng dụng Desktop (Electron)
make desktop-run
make desktop-package-linux   # hoặc make desktop-package-win

# Ứng dụng Android (Kotlin/Compose — nối host qua http://10.0.2.2:8080/api/v1)
cd apps/android && ./gradlew testDebugUnitTest assembleDebug

# IoT CLI Simulator (1 lệnh mô phỏng normal / overheat / cold / sensor-fault)
python3 iot/simulator/run_scenario.py --scenario overheat --cycles 6 --interval 5
```

Để nối **Wokwi Web** thật về Backend local qua Cloudflare Tunnel miễn phí, xem [docs/operations/FREE_IOT_TUNNEL_GUIDE.md](docs/operations/FREE_IOT_TUNNEL_GUIDE.md) và [iot/README.md](iot/README.md).

---

## Kiểm thử & Cổng chất lượng (Quality Gates)

```bash
# Kiểm tra toàn bộ từng thành phần
make backend-lint && make backend-test
make ai-lint && cd services/ai && AI_INTERNAL_TOKEN="" NO_PROXY="127.0.0.1,localhost" uv run pytest
cd apps/web && npm run lint && NODE_OPTIONS="--no-experimental-webstorage" npm test && npm run build
cd apps/desktop && npm run lint && npm test
NO_PROXY="127.0.0.1,localhost" python3 iot/simulator/test_simulator.py

# Cổng kiểm tra ranh giới an toàn AI, secret, ADR↔DEC và chuẩn repo
bash scripts/check_standard.sh
```

---

## Quy tắc bảo mật & dữ liệu

- Không commit `.env`, mật khẩu, JWT/device secret, model weights (`*.pt`, `*.onnx`), hay raw dataset vào Git (chỉ commit `infra/.env.example`).
- Dữ liệu mô phỏng và dataset công khai luôn được gắn nhãn rõ nguồn (`SIMULATED` / `PUBLIC_DATASET` / `USER_UPLOAD`), không trình bày như quan sát trang trại thật.
- Xem quy tắc làm việc chung cho lập trình viên và AI coding agent tại [AGENTS.md](AGENTS.md) và [TEAM_HANDOFF.md](TEAM_HANDOFF.md).
