# Nhiệm vụ thành viên — Smart Poultry

Thư mục này quản lý kế hoạch công việc theo từng giai đoạn (Phase) cho 3 thành viên. Mọi thay đổi về hợp đồng API, schema DB hoặc quyết định kiến trúc vẫn phải đồng bộ với nguồn sự thật trong `docs/` (`API_CONTRACT.md`, `OPEN_DECISIONS.md`, `03_DECISION_STATUS.md`).

## 1. Cấu trúc theo từng Phase

Mỗi giai đoạn nằm trong 1 thư mục riêng (`phase-2/`, `phase-3/`, ...):

| Thành viên | Vai trò chính | Thư mục sở hữu chính | File nhiệm vụ Phase 2 | Tiến độ hiện tại (2026-12-21) |
|---|---|---|---|---|
| **TV1 — Mạnh** | AI Service, Hạ tầng B2/Hybrid, Project Owner | `services/ai/`, `infra/`, `docs/decisions/` | [phase-2/tv1-manh.md](phase-2/tv1-manh.md) | **Hoàn tất** (`P2-TV1-01` → `05`, fine-tune YOLO11s đa chuồng `mAP@0.5=0.9537`, chốt 18/20 `OPEN_DECISIONS`) |
| **TV2 — Đạt** | Backend Core & Web Frontend | `services/backend/`, `apps/web/` | [phase-2/tv2.md](phase-2/tv2.md) | **Hoàn tất** (PR #11 & #12 đã merge, full UI test Chrome 5/5 luồng PASS + vá 3 lỗi UI & gom nhóm Zone) |
| **TV3 — Thiều** | IoT / ESP32 / Wokwi / Simulator & E2E QA | `iot/`, `docs/quality/` | [phase-2/tv3.md](phase-2/tv3.md) | Đã thông E2E Wokwi ↔ Web (`P2-TV3-01`); còn tùy chọn `P2-TV3-02..04` (simulator local / safe-state `DEC-015` / biên bản QA) |

## 2. Bước 0 — Chốt nhanh `OPEN_DECISIONS` trước khi code Phase 2

Hiện đã có **18/20 quyết định đạt `APPROVED`** (Owner Mạnh chốt ngày `2026-12-20`, cập nhật tại [OPEN_DECISIONS.md](../decisions/OPEN_DECISIONS.md) và [03_DECISION_STATUS.md](../ai-standard/03_DECISION_STATUS.md)):

- [x] **`DEC-017` (Android/Desktop):** Chốt Web-only MVP cho kỳ này (`apps/android`, `apps/desktop` là hướng phát triển).
- [x] **`DEC-005` (AI job execution):** Chốt giữ in-process async worker (`AiExecutorConfig`) cho đồ án, chưa cần queue ngoài.
- [x] **`DEC-002` & `DEC-007` (Auth & Device Token):** Duyệt `ADR-002`; giữ JWT stateless + `revoked_tokens` + auto-logout `401` (chưa cần `/auth/refresh`) và `X-Device-Token` constant-time compare.
- [x] **`DEC-006` & `DEC-008` (IoT protocol & chu kỳ gửi):** Chốt HTTP polling + chu kỳ lấy mẫu (demo `10s`, chuẩn `60s` khớp `DEC-014`).
- [x] **`DEC-009` & `DEC-010` (Quy tắc Đàn gà):** Chốt 1 chuồng chỉ có tối đa 1 đàn `ACTIVE` và 1 bản ghi tổng hợp/ngày.
- [ ] **`DEC-015` (Chế độ `AUTOMATIC` & Safe-state):** Giữ `OPEN` và giữ khóa `AUTOMATIC` cho tới khi TV3 hoàn thiện bảng safe-state phần cứng (`P2-TV3-03`).
- [x] **`DEC-012`, `DEC-016`, `DEC-019` & `DEC-020`:** Chốt bộ model AI (`chicken_yolov11s` + `chronos-bolt-tiny`), nguồn ngưỡng có version/trích dẫn, chính sách retention và phân quyền `STAFF` theo chuồng.

## 3. Quy tắc làm việc & phối hợp Git

1. **Không commit trực tiếp lên `main`**: kéo `main` mới nhất rồi tách nhánh theo quy ước `feature/<module>-<short-name>` hoặc `fix/<module>-<short-name>`.
2. **Tôn trọng ranh giới thư mục**: hạn chế sửa chéo thư mục của thành viên khác; nếu cần đổi contract chung (`API_CONTRACT.md`, `infra/compose.yaml`) phải báo nhóm trước.
3. **Chạy local không cần B2**: đặt `MEDIA_STORAGE_TYPE=local` trong `infra/.env` rồi `make up`. Nếu dùng B2 chung, dùng Application Key giới hạn 1 bucket do TV1 cấp (không commit vào Git).
4. **Bắt buộc chạy xanh trước khi mở PR**:
   - Backend: `make backend-lint && make backend-test`
   - AI: `make ai-lint && make ai-test`
   - Web: `make web-lint && make web-test` (trên Node 26 thêm `NODE_OPTIONS="--no-experimental-webstorage"`) và `npm run build`
   - Chuẩn repo: `bash scripts/check_standard.sh`

## 4. Mốc ghép nối (Integration Milestones) Phase 2

- **Mốc 1 (Cuối Chặng 1):**
  - [x] TV1 xong ngưỡng động `recommender.py` + healthcheck AI `DEGRADED` (`503`) + fine-tune YOLO11s đa chuồng (`mAP@0.5 = 0.9537`) & báo cáo đánh giá (`20/20` pytest pass).
  - [x] TV2 xong phân quyền `STAFF` theo chuồng + auto-logout khi `401` + sửa lỗi form `422` & lọc media `PENDING` + `/api/v1/health/ready` + job dọn media `PENDING` quá hạn + gom Zone `#/iot` (full Chrome UI test 5/5 PASS).
  - [x] TV3 xong Wokwi gửi telemetry `GOOD` + nhận lệnh quạt `TURN_ON` + trả `ACK` khép kín với Backend/Web (qua Cloudflare Tunnel + NTP re-sync 90s).
- **Mốc 2 (Cuối Chặng 2 — Nghiệm thu E2E):**
  - [ ] Chạy trọn 2 luồng E2E: (1) `IoT → Backend → Alert/AI Risk → Web → Lệnh quạt → IoT ACK`; (2) `Web Upload → B2 → Backend Complete → AI YOLO/DBSCAN → Web hiển thị kết quả`.
