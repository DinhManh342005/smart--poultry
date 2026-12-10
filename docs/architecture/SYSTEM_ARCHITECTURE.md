# 🏗️ DOC-02 — System Architecture

---

## 🎯 1. Architecture overview

**BASELINE:** Modular Monolith cho nghiệp vụ Java/Spring Boot, kết hợp Python AI Service riêng. Không triển khai microservices đầy đủ trong giai đoạn đầu.

Sơ đồ dưới đây thể hiện luồng logic tổng quan. Các mũi tên nét đứt là luồng media/AI dự kiến, chưa có nghĩa là tích hợp đã hoàn chỉnh.

```mermaid
flowchart LR
  User[Người dùng] --> Web[Web / React]
  User -.-> Mobile[Android - later]
  User -.-> Desktop[Electron - later]

  Web <-->|REST API| API[Backend / Spring Boot]
  Mobile <-->|REST API| API
  Desktop <-->|REST API| API

  subgraph Backend[Backend modular monolith]
    API --> Domain[Nghiệp vụ farm, flock, care, IoT, media, alerts]
    Domain --> AIIntegration[AI integration / job orchestration]
    Domain --> Control[Control Service / safety validation]
  end

  DB[(MySQL)] <--> Domain
  Domain -.->|Lưu file media| Storage[(File Storage)]
  AIIntegration -.->|Yêu cầu phân tích kèm media_url| AI[AI Service / Python FastAPI]
  Storage -.->|AI cần truy cập được ảnh/video| AI
  AI -.->|Kết quả phân tích / recommendation| AIIntegration

  Device[ESP32 / Wokwi Simulator] -->|Telemetry| API
  Control --> Adapter[Device Adapter]
  Adapter -->|Lệnh đã qua kiểm tra| Device
```

**Hiện trạng media–AI:** AI Service đã có endpoint nhận `media_url` và có thể tải URL HTTP(S); đường dẫn local phải tồn tại bên trong container AI. Backend hiện chưa có luồng upload/phục vụ media và gọi endpoint AI; Compose cũng chưa mount thư mục upload chung giữa Backend và AI. Vì vậy, các mũi tên nét đứt media/AI ở trên mô tả luồng mục tiêu, chưa phải luồng chạy end-to-end. Cách truyền bằng URL nội bộ hay volume chung chưa được chốt; xem [DEC-004](../decisions/OPEN_DECISIONS.md).

---

## 📐 2. Architectural principles

1. Business rules nằm trong Backend, không nằm rải rác trong controller hoặc frontend.
2. AI Service là computational service: inference, forecasting, anomaly detection và trả kết quả có cấu trúc.
3. Control Service là thành phần duy nhất quyết định và phát lệnh thiết bị.
4. Database là nguồn dữ liệu nghiệp vụ chính; AI không truy cập trực tiếp database Backend.
5. Video và model artifact không lưu trực tiếp dưới dạng BLOB trong MySQL.
6. Các job nặng (video inference, batch evaluation) chạy bất đồng bộ.
7. Có thể thay simulator bằng thiết bị thật qua adapter mà không đổi nghiệp vụ cốt lõi.

---

## 🧩 3. Logical components

### 3.1 Client layer

- 🌐 **React Web:** giao diện chính, đầy đủ chức năng.
- 📱 **Android:** giám sát, cảnh báo và điều khiển được phân quyền; giai đoạn sau.
- 🖥️ **Electron:** đóng gói Web; không tạo business logic riêng.

### 3.2 Backend modular monolith

Các module đề xuất:

| Module | Mô tả |
|--------|-------|
| identity | users, roles, authentication, authorization. |
| farm | farms, houses, assignments. |
| flock | flock lifecycle, daily records, events. |
| care | feed, water, care schedules, care records. |
| iot | device registry, telemetry ingestion, sensor state. |
| media | media metadata, upload lifecycle. |
| ai-integration | AI job orchestration, result persistence. |
| alert | alert lifecycle and deduplication. |
| control | modes, policies, safety validation, commands, device feedback. |
| knowledge | curated content and source metadata. |
| reporting | dashboard queries and export. |
| audit | sensitive action history. |

Mỗi module sở hữu nghiệp vụ và repository của mình. Tránh module này truy cập repository nội bộ của module khác; giao tiếp qua application service/interface hoặc domain event nội bộ.

### 3.3 AI Service

- 🌐 **API layer:** FastAPI request validation.
- 🔧 **Application layer:** inference job orchestration.
- 👁️ **CV pipeline:** frame extraction, detection, region aggregation, optional tracking.
- 📈 **Time-series pipeline:** preprocessing, anomaly detection, forecasting.
- ⚖️ **Risk/recommendation:** structured evidence aggregation.
- 📦 **Model registry/metadata:** model name, version, artifact reference, evaluation metadata.

### 3.4 IoT adapter

Chuẩn hóa giao tiếp simulator/device thành telemetry và command contract. Không để business logic phụ thuộc trực tiếp vào Wokwi-specific payload.

---

## 🔒 4. Trust boundaries

| # | Trust boundary |
|---|----------------|
| 🚫 1 | Client không được tự quyết định quyền hoặc safety policy. |
| 🤖 2 | AI response là dữ liệu không đáng tin tuyệt đối; Backend phải validate schema, timestamp, source và confidence. |
| 🎮 3 | Device command phải được Backend xác thực quyền và kiểm tra safety. |
| 📁 4 | File upload phải kiểm tra loại file, dung lượng, tên lưu trữ và quyền truy cập. |
| 🔐 5 | Không đưa secret, JWT, API key hoặc thông tin nhạy cảm vào log. |

---

## 🌊 5. Data flows

### 5.1 Telemetry

Device adapter → authenticated ingestion → validation → persistence → latest-state update → threshold evaluation → optional AI analysis → alert/dashboard.

### 5.2 Video

Client upload → media metadata → analysis job → AI Service → result validation → result persistence → client retrieval.

### 5.3 Control

Sensor/AI signal → policy evaluation → safety checks → command record → adapter dispatch → acknowledgement/state verification → audit.

---

## 🚀 6. Deployment proposal

**Local development:**

- 🐬 MySQL container hoặc local MySQL.
- ☕ Spring Boot API.
- 🐍 Python FastAPI AI service.
- ⚛️ React dev server.
- 📡 IoT simulator/Wokwi.
- 📂 Local file storage directory.

Production-like demo có thể dùng Docker Compose. Chưa khóa cloud provider, broker, object storage hoặc CI platform.

---

## ⚡ 7. Resilience and failure behavior

| Failure | Expected behavior |
|---------|-------------------|
| 🤖 AI Service unavailable | Quản lý cơ bản vẫn hoạt động; AI job báo failed/retry theo policy |
| 🐬 Database unavailable | Không xác nhận ghi thành công; trả lỗi rõ ràng |
| 📡 Sensor stale/invalid | Đánh dấu dữ liệu không tin cậy; không dùng cho automatic action thông thường |
| ⏱️ Device command timeout | Đánh dấu UNKNOWN/FAILED theo trạng thái xác minh; tạo cảnh báo |
| 📁 File missing | Job không chạy; trả lỗi media unavailable |
| 🔌 Client disconnect | Job bất đồng bộ vẫn có thể tiếp tục; client truy vấn trạng thái sau |

---

## 📌 8. Architecture decisions

- **ADR-001:** Modular Monolith + Python AI Service.
- **ADR-002:** Backend owns domain data; AI Service does not connect to MySQL.
- **ADR-003:** Control Service owns actuator commands.
- **ADR-004:** Video processing is asynchronous.
- **ADR-005:** Web is the primary MVP client; Android/Desktop follow.

Chi tiết quyết định và các lựa chọn còn mở được quản lý tại [`11_OPEN_DECISIONS.md`](../decisions/OPEN_DECISIONS.md).
