# Smart Poultry Farm — Bộ tài liệu kỹ thuật dự án

**Phiên bản bộ tài liệu:** `1.0.0` (Cập nhật `2026-12-27`)  
**Trạng thái:** Baseline hoàn thiện (Phase 1–3 đã tích hợp trên `main`, 20/20 quyết định `DEC` đã `APPROVED`)  
**Tài liệu phạm vi gốc:** `Đặc tả tổng thể dự án – Hệ thống giám sát và quản lý chuồng gà thông minh tích hợp AI`

## 1. Mục đích

Bộ tài liệu này là **nguồn sự thật (Source of Truth)** của toàn hệ thống, phục vụ:
- Lập trình viên và AI coding agent triển khai, mở rộng mà không suy đoán hợp đồng.
- Reviewer và Tester đối chiếu kiến trúc, API, database, tiêu chuẩn an toàn và kết quả nghiệm thu E2E.

## 2. Danh mục tài liệu

| Mã | Tài liệu | Nội dung chính |
|---|---|---|
| DOC-00 | [00_PROJECT_GUIDE.md](00_PROJECT_GUIDE.md) | Quy tắc quản lý tài liệu, mã định danh và nguồn sự thật |
| DOC-01 | [01_PROJECT_BASELINE.md](01_PROJECT_BASELINE.md) & [01_SRS_REQUIREMENTS.md](01_SRS_REQUIREMENTS.md) | Phạm vi chốt & yêu cầu chức năng, phi chức năng, nghiệp vụ |
| DOC-02 | [SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md) | Kiến trúc tổng thể và ranh giới thành phần |
| DOC-03 | [BACKEND_SPECIFICATION.md](specifications/backend/BACKEND_SPECIFICATION.md) | Đặc tả Backend Spring Boot & quy ước lập trình Java |
| DOC-04 | [AI_SPECIFICATION.md](specifications/ai/AI_SPECIFICATION.md), [AI_EVALUATION_REPORT.md](specifications/ai/AI_EVALUATION_REPORT.md) & [BARN_CAMERA_AND_DEMO_MEDIA_GUIDE.md](specifications/ai/BARN_CAMERA_AND_DEMO_MEDIA_GUIDE.md) | Đặc tả AI Service, báo cáo đánh giá (`YOLO11s`, `Chronos-Bolt`) & sơ đồ chuồng/góc cam chuẩn cho AI Vision |
| DOC-05 | [IOT_AND_CONTROL_SPECIFICATION.md](specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md) | Đặc tả IoT, telemetry, điều khiển 3 chế độ & an toàn Safe-State |
| DOC-06 | [DATA_ARCHITECTURE.md](architecture/DATA_ARCHITECTURE.md) | Mô hình dữ liệu MySQL 8.4 (29 bảng, Flyway) và lưu trữ media |
| DOC-07 | [API_CONTRACT.md](contracts/api/API_CONTRACT.md) | Hợp đồng REST API liên thành phần (bao gồm `AUTOMATIC` & `/simulation/clock`) |
| DOC-07b | [TELEMETRY_CONTRACT.md](contracts/iot/TELEMETRY_CONTRACT.md) & [COMMAND_CONTRACT.md](contracts/iot/COMMAND_CONTRACT.md) | Hợp đồng bản tin IoT (Telemetry, Command Poll, ACK) |
| DOC-07c | [FARM_OPERATIONS_SCHEMA.md](contracts/backend/FARM_OPERATIONS_SCHEMA.md) | Schema chi tiết nghiệp vụ vận hành trang trại |
| DOC-08 | [FRONTEND_SPECIFICATION.md](specifications/frontend/FRONTEND_SPECIFICATION.md) | Đặc tả giao diện đa nền tảng (Web / Desktop / Android) |
| DOC-09 | [TEST_STRATEGY.md](quality/TEST_STRATEGY.md), [MEDIA_AI_E2E_TEST_PLAN.md](quality/MEDIA_AI_E2E_TEST_PLAN.md) & [E2E_VERIFICATION_REPORT.md](quality/E2E_VERIFICATION_REPORT.md) | Chiến lược kiểm thử & biên bản nghiệm thu E2E Phase 2–3 |
| DOC-10 | [LOCAL_DEVELOPMENT.md](operations/LOCAL_DEVELOPMENT.md) | Hướng dẫn cài đặt và phát triển cục bộ từng service |
| DOC-11 | [OPEN_DECISIONS.md](decisions/OPEN_DECISIONS.md) & [decisions/README.md](decisions/README.md) | Nhật ký 20/20 quyết định kiến trúc (`DEC-001` → `DEC-020`, `APPROVED`) & 7 ADR |
| DOC-12 | [IMPLEMENTATION_PLAN.md](operations/IMPLEMENTATION_PLAN.md) | Phân rã task gốc theo 8 giai đoạn |
| DOC-13 | [PULL_REQUEST_WORKFLOW.md](operations/PULL_REQUEST_WORKFLOW.md) | Quy trình nhánh Git, review và merge Pull Request |
| DOC-14 | [DOCKER.md](operations/DOCKER.md) & [FREE_IOT_TUNNEL_GUIDE.md](operations/FREE_IOT_TUNNEL_GUIDE.md) | Chạy full stack Docker Compose & kết nối Wokwi qua Cloudflare Tunnel |
| AI-STD | [ai-standard/README.md](ai-standard/README.md) | Chuẩn an toàn, approval gates và trạng thái quyết định cho AI agent |
| TASKS | [tasks/README.md](tasks/README.md) | Bảng tổng hợp tiến độ Phase 2 & Phase 3 của 3 thành viên |

## 3. Thứ tự đọc nhanh

- **Mọi thành viên:** [00_PROJECT_GUIDE.md](00_PROJECT_GUIDE.md) → [01_PROJECT_BASELINE.md](01_PROJECT_BASELINE.md) → [SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md).
- **Backend:** [BACKEND_SPECIFICATION.md](specifications/backend/BACKEND_SPECIFICATION.md), [DATA_ARCHITECTURE.md](architecture/DATA_ARCHITECTURE.md), [API_CONTRACT.md](contracts/api/API_CONTRACT.md).
- **AI:** [AI_SPECIFICATION.md](specifications/ai/AI_SPECIFICATION.md), [AI_EVALUATION_REPORT.md](specifications/ai/AI_EVALUATION_REPORT.md), [API_CONTRACT.md](contracts/api/API_CONTRACT.md).
- **IoT / Control:** [IOT_AND_CONTROL_SPECIFICATION.md](specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md), [TELEMETRY_CONTRACT.md](contracts/iot/TELEMETRY_CONTRACT.md), [COMMAND_CONTRACT.md](contracts/iot/COMMAND_CONTRACT.md), [`iot/README.md`](../iot/README.md).
- **Frontend (Web / Desktop / Android):** [FRONTEND_SPECIFICATION.md](specifications/frontend/FRONTEND_SPECIFICATION.md), [API_CONTRACT.md](contracts/api/API_CONTRACT.md), [`.agents/skills/smart-poultry-glass-ui/SKILL.md`](../.agents/skills/smart-poultry-glass-ui/SKILL.md).

## 4. Nguyên tắc nguồn sự thật

1. [SRS](01_SRS_REQUIREMENTS.md) là nguồn chuẩn cho yêu cầu và mã requirement.
2. [System Architecture](architecture/SYSTEM_ARCHITECTURE.md) là nguồn chuẩn cho ranh giới thành phần và luồng hệ thống.
3. Các file trong `specifications/` là nguồn chuẩn cho triển khai từng miền.
4. [DATA_ARCHITECTURE.md](architecture/DATA_ARCHITECTURE.md) và Flyway migrations là nguồn chuẩn cho dữ liệu.
5. [API_CONTRACT.md](contracts/api/API_CONTRACT.md) và `contracts/iot/` là nguồn chuẩn cho giao tiếp liên thành phần.
6. Nếu tài liệu mâu thuẫn, không tự suy đoán: cập nhật vào [OPEN_DECISIONS.md](decisions/OPEN_DECISIONS.md) để Owner xác nhận.

## 5. Cấu trúc repository thực tế

```text
smart-poultry/
├── README.md                   # Tổng quan & hướng dẫn chạy nhanh toàn hệ thống
├── TEAM_HANDOFF.md             # Tài liệu bàn giao & cổng kết nối nhóm
├── AGENTS.md / CLAUDE.md       # Quy tắc bắt buộc cho AI coding agent
├── Makefile                    # Lệnh chuẩn build, lint, test, Docker, Desktop
├── .github/workflows/ci.yaml   # CI tự động kiểm tra chất lượng và ranh giới an toàn
├── .agents/skills/             # Skill chuẩn hóa UI đa nền tảng (Glassmorphism)
│
├── apps/                       # 3 ứng dụng khách đồng bộ giao diện
│   ├── web/                    # React 18 + TypeScript + Vite + Tailwind (Nginx)
│   ├── desktop/                # Electron bọc Web UI + System Tray + OS CRITICAL alert
│   └── android/                # Kotlin + Jetpack Compose + Material 3 (API 26–35)
│
├── services/                   # Dịch vụ lõi phía máy chủ
│   ├── backend/                # Spring Boot 3.4 (Java 21) + MySQL 8.4 + Flyway (29 bảng)
│   └── ai/                     # FastAPI (Python 3.12+/uv) — YOLO11s, Chronos-Bolt, Risk
│
├── iot/                        # ESP32/Wokwi (DHT22, MQ2, FAN, HEATER, LCD 20×4) & CLI Simulator
├── infra/                      # Docker Compose, .env.example, cấu hình CORS Backblaze B2
├── data/                       # Manifest quản trị model/dataset & ảnh test cục bộ (không commit raw data)
├── scripts/                    # check_standard.sh, agent_policy.sh, b2_apply_cors.sh
└── docs/                       # Toàn bộ tài liệu kỹ thuật, hợp đồng, ADR và biên bản E2E
```
