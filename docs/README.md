# Smart Poultry Farm — Bộ tài liệu kỹ thuật dự án

**Phiên bản bộ tài liệu:** 0.1.0  
**Trạng thái:** Draft / Baseline kỹ thuật đề xuất  
**Tài liệu phạm vi gốc:** `Đặc tả tổng thể dự án – Hệ thống giám sát và quản lý chuồng gà thông minh tích hợp AI`

## 1. Mục đích

Bộ tài liệu này chuyển đặc tả tổng thể dự án thành các đặc tả đủ rõ để:
- Lập trình viên triển khai theo từng module.
- AI coding agent đọc đúng phạm vi và tạo thay đổi có kiểm soát.
- Reviewer đối chiếu implementation với yêu cầu.
- Tester xây dựng test case và nghiệm thu.
- Các thành viên phối hợp mà không phải suy đoán hợp đồng giữa Backend, AI, IoT và Frontend.

## 2. Danh mục tài liệu

| Mã | Tài liệu | Nội dung chính |
|---|---|---|
| DOC-00 | [00_PROJECT_GUIDE.md](00_PROJECT_GUIDE.md) | Quy tắc quản lý tài liệu và nguồn sự thật |
| DOC-01 | [01_SRS_REQUIREMENTS.md](01_SRS_REQUIREMENTS.md) | Yêu cầu chức năng, phi chức năng, nghiệp vụ |
| DOC-02 | [02_SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md) | Kiến trúc tổng thể và ranh giới thành phần |
| DOC-03 | [03_BACKEND_SPECIFICATION.md](specifications/backend/BACKEND_SPECIFICATION.md) | Đặc tả Backend Spring Boot |
| DOC-04 | [04_AI_SPECIFICATION.md](specifications/ai/AI_SPECIFICATION.md) | Đặc tả AI Service và thực nghiệm mô hình (xem thêm [AI_EVALUATION_REPORT.md](specifications/ai/AI_EVALUATION_REPORT.md)) |
| DOC-05 | [05_IOT_AND_CONTROL_SPECIFICATION.md](specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md) | IoT, telemetry và điều khiển tự động |
| DOC-06 | [06_DATABASE_DESIGN.md](architecture/DATA_ARCHITECTURE.md) | Mô hình dữ liệu và quy tắc lưu trữ |
| DOC-07 | [07_API_CONTRACT.md](contracts/api/API_CONTRACT.md) | Hợp đồng API liên thành phần |
| DOC-08 | [08_FRONTEND_SPECIFICATION.md](specifications/frontend/FRONTEND_SPECIFICATION.md) | Đặc tả giao diện và hành vi UI |
| DOC-09 | [09_TEST_AND_ACCEPTANCE.md](quality/TEST_STRATEGY.md) | Kiểm thử và tiêu chí nghiệm thu |
| DOC-10 | [10_DEVELOPMENT_AND_AGENT_GUIDE.md](operations/LOCAL_DEVELOPMENT.md) | Quy trình phát triển, giao việc và kiểm soát agent |
| DOC-11 | [11_OPEN_DECISIONS.md](decisions/OPEN_DECISIONS.md) | Các quyết định còn mở cần chốt |
| DOC-12 | [IMPLEMENTATION_PLAN.md](operations/IMPLEMENTATION_PLAN.md) | Phân rã task nhỏ, dependency và acceptance criteria theo 8 giai đoạn (Bổ sung cho DOC-10) |
| DOC-13 | [PULL_REQUEST_WORKFLOW.md](operations/PULL_REQUEST_WORKFLOW.md) | Quy trình tạo, review và merge Pull Request khi cập nhật task |
| DOC-14 | [DOCKER.md](operations/DOCKER.md) | Hướng dẫn khởi tạo và chạy hệ thống bằng Docker Compose |
| TASKS | [tasks/README.md](tasks/README.md) | Bảng chia nhiệm vụ từng thành viên theo từng Phase (Phase 2+) |

## 3. Thứ tự đọc

- **Mọi thành viên:** [DOC-00](00_PROJECT_GUIDE.md) → tài liệu tổng thể → [DOC-01](01_SRS_REQUIREMENTS.md) → [DOC-02](architecture/SYSTEM_ARCHITECTURE.md).
- **Backend:** [DOC-03](specifications/backend/BACKEND_SPECIFICATION.md), [DOC-06](architecture/DATA_ARCHITECTURE.md), [DOC-07](contracts/api/API_CONTRACT.md), [DOC-09](quality/TEST_STRATEGY.md), [DOC-10](operations/LOCAL_DEVELOPMENT.md).
- **AI:** [DOC-04](specifications/ai/AI_SPECIFICATION.md), [DOC-06](architecture/DATA_ARCHITECTURE.md), [DOC-07](contracts/api/API_CONTRACT.md), [DOC-09](quality/TEST_STRATEGY.md), [DOC-10](operations/LOCAL_DEVELOPMENT.md).
- **IoT/control:** [DOC-05](specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md), [DOC-03](specifications/backend/BACKEND_SPECIFICATION.md), [DOC-06](architecture/DATA_ARCHITECTURE.md), [DOC-07](contracts/api/API_CONTRACT.md), [DOC-09](quality/TEST_STRATEGY.md).
- **Frontend:** [DOC-08](specifications/frontend/FRONTEND_SPECIFICATION.md), [DOC-01](01_SRS_REQUIREMENTS.md), [DOC-07](contracts/api/API_CONTRACT.md).
- **Reviewer/Tester:** [DOC-01](01_SRS_REQUIREMENTS.md), [DOC-07](contracts/api/API_CONTRACT.md), [DOC-09](quality/TEST_STRATEGY.md) và tài liệu chuyên môn liên quan.

## 4. Trạng thái nội dung

- `BASELINE`: nội dung được kế thừa từ đặc tả tổng thể và được xem là phạm vi gốc.
- `PROPOSED`: đề xuất kỹ thuật để triển khai; cần được nhóm xác nhận trước khi khóa.
- `TBD`: chưa đủ thông tin; không được tự ý giả định khi ảnh hưởng đến hợp đồng hoặc dữ liệu.
- `DEPRECATED`: nội dung đã bị thay thế; giữ lại để truy vết.

## 5. Nguyên tắc nguồn sự thật

1. Tài liệu tổng thể xác định mục tiêu, phạm vi và ưu tiên sản phẩm.
2. [SRS](01_SRS_REQUIREMENTS.md) là nguồn chuẩn cho yêu cầu và mã requirement.
3. [System Architecture](architecture/SYSTEM_ARCHITECTURE.md) là nguồn chuẩn cho ranh giới thành phần và luồng hệ thống.
4. [Backend](specifications/backend/BACKEND_SPECIFICATION.md)/[AI](specifications/ai/AI_SPECIFICATION.md)/[IoT](specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md)/[Frontend](specifications/frontend/FRONTEND_SPECIFICATION.md) Specification là nguồn chuẩn cho cách triển khai từng miền.
5. [Database Design](architecture/DATA_ARCHITECTURE.md) là nguồn chuẩn cho mô hình dữ liệu logic.
6. [API Contract](contracts/api/API_CONTRACT.md) là nguồn chuẩn cho giao tiếp giữa các thành phần.
7. [Test & Acceptance](quality/TEST_STRATEGY.md) là nguồn chuẩn cho điều kiện hoàn thành.
8. Nếu hai tài liệu mâu thuẫn, không tự chọn một cách hiểu. Tạo mục trong [11_OPEN_DECISIONS.md](decisions/OPEN_DECISIONS.md), đề xuất cách xử lý và cập nhật tài liệu sau khi được duyệt.

## 6. Phạm vi kỹ thuật mặc định

- Backend: Java + Spring Boot, Modular Monolith.
- Database: MySQL.
- AI Service: Python + FastAPI.
- Web: React + TypeScript.
- IoT: ESP32/Wokwi mô phỏng.
- Android: Kotlin; Desktop: Electron đóng gói Web — triển khai sau Web MVP.
- Hệ thống demo được phép dùng dữ liệu mô phỏng và dữ liệu hình ảnh/video công khai; phải gắn nhãn nguồn dữ liệu.

Các phiên bản framework, thư viện, model và deployment chưa khóa ở bộ tài liệu này. Chốt phiên bản trong repository khi khởi tạo dự án và ghi lại tại Architecture Decision Record.

## 7. Cấu trúc repository khuyến nghị

```text
smart-poultry/
│
├── README.md
├── .gitignore
├── .editorconfig
├── Makefile
│
├── docs/                       # Tài liệu chuẩn của toàn dự án
│   ├── README.md
│   ├── 00_PROJECT_GUIDE.md     # Quy tắc chung cho dev/AI agent
│   ├── 01_PROJECT_BASELINE.md  # Phạm vi và chức năng đã chốt
│   │
│   ├── architecture/           # Kiến trúc hệ thống
│   │   ├── SYSTEM_ARCHITECTURE.md
│   │   └── DATA_ARCHITECTURE.md
│   │
│   ├── specifications/         # Đặc tả từng thành phần (kèm quy ước lập trình)
│   │   ├── backend/
│   │   ├── ai/
│   │   ├── frontend/
│   │   └── iot-control/
│   │
│   ├── contracts/              # Hợp đồng giao tiếp giữa các thành phần
│   │   ├── api/                # OpenAPI, request/response
│   │   └── events/             # Event, message schema
│   │
│   ├── database/               # Thiết kế cơ sở dữ liệu
│   │   ├── ERD/
│   │   ├── migrations/
│   │   └── data-dictionary/
│   │
│   ├── quality/                # Kiểm thử và nghiệm thu
│   ├── operations/             # Cài đặt, chạy, triển khai
│   └── decisions/              # Lịch sử quyết định kiến trúc (ADR)
│
├── apps/                       # Các ứng dụng giao diện
│   ├── web/
│   ├── android/                # (kế hoạch, chưa có trong repo)
│   └── desktop/                # (kế hoạch, chưa có trong repo)
│
├── services/                   # Các service xử lý nghiệp vụ
│   ├── backend/                # Spring Boot + Maven
│   │   ├── pom.xml
│   │   ├── mvnw
│   │   ├── mvnw.cmd
│   │   ├── src/
│   │   │   ├── main/
│   │   │   │   ├── java/
│   │   │   │   └── resources/
│   │   │   └── test/
│   │   └── config/             # checkstyle, editorconfig (kế hoạch)
│   │
│   └── ai/                     # Python + FastAPI (uv)
│       ├── pyproject.toml
│       ├── uv.lock
│       ├── app/
│       │   ├── api/
│       │   ├── schemas/
│       │   ├── services/
│       │   ├── pipelines/
│       │   ├── models/
│       │   ├── evaluation/
│       │   └── core/
│       └── tests/
│
├── iot/                        # ESP32, Wokwi, giao thức IoT
│   ├── firmware/               # (PlatformIO + C++ skeleton, chưa compile trên host)
│   ├── simulator/              # (Wokwi diagram/toml, các kịch bản JSON)
│   └── contracts/              # telemetry, command, ack schema JSON
│
├── data/                       # Quản lý dữ liệu AI (hiện chưa có thư mục thực)
│   ├── manifests/
│   ├── raw/
│   ├── processed/
│   ├── synthetic/
│   └── external/
│
├── infra/                      # Hạ tầng và môi trường chạy
│   ├── compose.yaml
│   ├── .env.example
│   └── (Dockerfiles ở mỗi service, chưa tách thư mục chung)
│
├── scripts/                    # Script hỗ trợ toàn dự án
│
└── .github/                    # Quy trình làm việc trên GitHub
    ├── workflows/              # (kế hoạch)
    ├── ISSUE_TEMPLATE/         # (kế hoạch)
    └── pull_request_template.md
```

## 8. Cách cập nhật

Mỗi thay đổi ảnh hưởng đến yêu cầu, API, database, AI output hoặc điều khiển phải:
- Nêu mã requirement/contract bị ảnh hưởng.
- Cập nhật tài liệu tương ứng trong cùng thay đổi code.
- Cập nhật test liên quan.
- Ghi quyết định nếu thay đổi kiến trúc hoặc hành vi đã thống nhất.

## 9. Kế hoạch triển khai

- [`operations/IMPLEMENTATION_PLAN.md`](operations/IMPLEMENTATION_PLAN.md): phân rã task nhỏ, dependency và acceptance criteria theo 8 giai đoạn (Repository foundation → Backend → Farm domain → IoT → Control → AI → Web MVP → Integration/release).