# Biên bản Nghiệm thu Kiểm thử Tích hợp E2E (`P2-TV3-04`)

- **Ngày thực hiện:** `2026-12-20` (UTC `15:44–15:47Z` / `22:44–22:47` GMT+7)
- **Môi trường:** Docker Compose full stack (`infra/compose.yaml`) trên Windows:
  - `smart-poultry-mysql-1` (`mysql:8.4`, `:3306`) — `healthy`
  - `smart-poultry-backend-1` (`smart-poultry-backend:latest`, `:8080`) — `healthy` (`GET /api/v1/health/ready` → `{"status":"UP","checks":{"database":"UP"}}`)
  - `smart-poultry-ai-1` (`smart-poultry-ai:latest`, `:8000->8001`) — `healthy` (`models_loaded`: `yolo=true`, `anomaly=true`, `forecast=true`, `risk=true`)
  - `smart-poultry-web-1` (`smart-poultry-web:latest`, `:5173->80`) — `Up` (Nginx reverse proxy `/api/` → `backend:8080`)
- **Cấu hình lưu trữ kiểm thử:** `MEDIA_STORAGE_TYPE=local`
- **Tài liệu đối chiếu:** [MEDIA_AI_E2E_TEST_PLAN.md](MEDIA_AI_E2E_TEST_PLAN.md), [TEST_STRATEGY.md](TEST_STRATEGY.md), [tv3.md](../tasks/phase-2/tv3.md)

---

## 1. Tổng hợp kết quả 3 luồng E2E

| Luồng | Phạm vi kiểm thử | Kết quả | Bằng chứng chính |
|---|---|---|---|
| **Luồng 1** | `IoT Simulator → Telemetry → Alert → AI Risk → Control (Accept & DEC-015) → Quạt ACK` | **PASS** | 12/12 gói telemetry HTTP `200`, Alert `WARNING/OPEN`, `AUTOMATIC` bị chặn `422`, AI `rule_based_risk/1.1.0` trả `ATTENTION` + 2 khuyến nghị, chấp nhận `INCREASE_VENTILATION` phát lệnh `SET_SPEED 100%` (`01a29422-3816-7094-b94e-69ba19fee4f1`), simulator poll & ACK `ACKNOWLEDGED` HTTP `200`. |
| **Luồng 2** | `Web Proxy Upload Media → Backend → AI Vision (YOLO + DBSCAN) → Result` | **PASS (local)** | `POST /api/v1/media` HTTP `201` (`01a29421-1265-7c77-870b-deea66ea9c5a`), `POST /analysis-jobs` HTTP `201` (`01a29421-1317-7fbf-a94b-00b02b7d96e4`), trạng thái `SUCCEEDED`, `GET /result` HTTP `200` (`framesProcessed=1`, `processingTimeMs=10592`, `schema=1.0`). |
| **Luồng 3** | `Phân quyền 3 role (admin / manager / staff) + giới hạn chuồng DEC-020` | **PASS** | Đăng nhập đủ 3 tài khoản (`admin`, `manager`, `staff`); `audit-logs`: `ADMIN=200`, `MANAGER=403`, `STAFF=403`; `STAFF` bị chặn `403` khi gửi lệnh quạt, đổi `control-mode` và truy cập chuồng không được gán; `MANAGER` xem chuồng `200`. |

---

## 2. Chi tiết bằng chứng từng luồng

### Luồng 1 — IoT → Telemetry → Alert → AI Risk → Điều khiển quạt → ACK
1. **Cấu hình ngưỡng chuồng `HOUSE_01` (`01a259d1-92c1-7bdf-9572-1a08c59d5525`):** `PUT /api/v1/houses/{houseId}/thresholds` → `HTTP 200` (`TEMPERATURE`: normal `20–30°C`, attention `18–33°C`, critical `15–37°C`, unit `CEL`).
2. **Bắn kịch bản quá nhiệt bằng CLI simulator 1-lệnh (`iot/simulator/run_scenario.py --scenario overheat --cycles 6`):**
   - Toàn bộ 12 gói telemetry (`ZONE_A` & `ZONE_B`, `sourceType: "SIMULATED"`) đều trả `HTTP 200`.
3. **Cảnh báo tự động:** `GET /api/v1/alerts?houseId=01a259d1-92c1-7bdf-9572-1a08c59d5525` → `HTTP 200`, ghi nhận 3 cảnh báo (mới nhất `WARNING/OPEN`).
4. **Khóa an toàn `DEC-015`:** `PUT /api/v1/houses/{houseId}/control-mode` với `mode=AUTOMATIC` → bị chặn `HTTP 422` (`BUSINESS_RULE_VIOLATION`). Chuyển `mode=AI_ASSISTED` → `HTTP 200`.
5. **AI Risk Evaluation thật (container `ai:8001`):** `POST /api/v1/ai/risk-evaluation` → `HTTP 200`, `level=ATTENTION`, `model=rule_based_risk/1.1.0`, sinh 2 khuyến nghị `PENDING_APPROVAL`:
   - `01a29421-11d9-720c-8fcd-86006a9fd82d` (`CHECK_SENSOR_CONNECTIVITY`): thử duyệt tự động không có `commandType` bị chặn an toàn `HTTP 422` (`Action 'CHECK_SENSOR_CONNECTIVITY' requires explicit commandType or cannot drive an actuator`).
   - `01a29421-11df-7e87-9eb5-45e019649bc7` (`INCREASE_VENTILATION`): `POST /api/v1/recommendations/{id}/accept` → `HTTP 200`, `status=ACCEPTED`, `executed=true`, phát lệnh `SET_SPEED` (`speed=100`, `commandId=01a29422-3816-7094-b94e-69ba19fee4f1`).
6. **Thiết bị poll & ACK:** Chạy `run_scenario.py` 1 chu kỳ → nhận lệnh `01a29422-3816-7094-b94e-69ba19fee4f1`, cập nhật `FAN=ON (100%)` và gửi `POST /ack` → `HTTP 200` (`status=ACKNOWLEDGED`).

### Luồng 2 — Camera / Media → AI Vision (YOLO + DBSCAN)
1. **Upload ảnh qua Web Nginx proxy (`:5173/api/v1/media`):** `POST /api/v1/media` (file PNG 128×128, `sourceType=SIMULATED`) → `HTTP 201`, `mediaId=01a29421-1265-7c77-870b-deea66ea9c5a`, `storageKey=2026-12/01a29421-1265-7c77-870b-deea66ea9c5a.png`.
2. **Tạo job phân tích Vision:** `POST /api/v1/media/{mediaId}/analysis-jobs` (`taskType=DETECTION`, `confidenceThreshold=0.30`) → `HTTP 201`, `jobId=01a29421-1317-7fbf-a94b-00b02b7d96e4`.
3. **Kết quả suy luận từ container `ai:8001`:** Job hoàn tất với `status=SUCCEEDED` (`error=null`), `GET /api/v1/analysis-jobs/{jobId}/result` → `HTTP 200` (`resultSchemaVersion=1.0`, `framesProcessed=1`, `mediaWidth=128`, `mediaHeight=128`, `processingTimeMs=10592`, `detections=[]`, `denseClusters=[]`).

### Luồng 3 — Phân quyền 3 vai trò (`ADMIN` / `FARM_MANAGER` / `STAFF`) & `DEC-020`
- Đăng nhập đủ 3 tài khoản: `admin` (`ADMIN`), `manager` (`FARM_MANAGER`), `staff` (`STAFF`) → đều `HTTP 200`.
- `GET /api/v1/admin/audit-logs`: `ADMIN` = **`200`**, `FARM_MANAGER` = **`403`**, `STAFF` = **`403`**.
- `POST /api/v1/devices/ESP32_POULTRY_01/commands` bằng `STAFF` → **`403 FORBIDDEN`**.
- `PUT /api/v1/houses/{houseId}/control-mode` bằng `STAFF` → **`403 FORBIDDEN`**.
- `GET /api/v1/houses/{houseId}` (chuồng không nằm trong `user_house_assignments` của `staff`) → `STAFF` = **`403 FORBIDDEN`**, `FARM_MANAGER` = **`200 OK`**.

---

## 3. Giới hạn & ghi chú còn lại
- Luồng 2 trong phiên nghiệm thu này chạy trên cấu hình `MEDIA_STORAGE_TYPE=local` với ảnh PNG mẫu 128×128 (không chứa đối tượng gà nên `detections=[]` là đúng kỳ vọng, chứng minh pipeline Docker `web → backend → ai (YOLO+DBSCAN) → mysql` vận hành thông suốt). Chế độ Backblaze B2 (`MEDIA_STORAGE_TYPE=s3`) yêu cầu key cloud B2 riêng theo `P2-TV1-04`.
- Toàn bộ unit test của simulator (`iot/simulator/test_simulator.py`: 5/5 PASS) và cổng kiểm tra `bash scripts/check_standard.sh` đạt `OK`.
