# Nhiệm vụ Phase 2 — TV2

- **Vai trò:** Backend Core (`services/backend/`) & Web Frontend (`apps/web/`)
- **Thư mục sở hữu chính:** `services/backend/`, `apps/web/`
- **Nhánh Git đề xuất:**
  - `feature/backend-auth-scope-cleanup`
  - `fix/web-e2e-polish`
- **Quyết định liên quan:** `DEC-002`, `DEC-007`, `DEC-009`, `DEC-010`, `DEC-015`, `DEC-019`, `DEC-020` (xem [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

- **Trạng thái (cập nhật 2026-12-19):** Đã merge **PR #11** (`fix/web-e2e-polish`, commit `03858bb`) và **PR #12** (`feature/backend-auth-scope-cleanup`, commit `b5ca5eb`). Toàn bộ automated lint, unit/integration test và build đã chạy xác minh xanh; phần kiểm thử tay/E2E trên stack thật (MySQL + AI + IoT) đang chờ ghép nối Mốc 2.

---

## Chặng 1 — Siết phân quyền, ổn định Auth & vá lỗi UI với Backend thật

### `P2-TV2-01` — Phân quyền theo chuồng cho `STAFF` (`DEC-020`)
- [x] Kiểm tra và siết chặt trên Backend: tài khoản vai trò `STAFF` chỉ được đọc/ghi dữ liệu và xem cảnh báo trên các chuồng có trong `user_house_assignments` (PR #12, `c225418`). *Lưu ý:* lệnh điều khiển trực tiếp, đổi chế độ/chính sách điều khiển và duyệt/từ chối khuyến nghị AI được giữ giới hạn chặt cho `ADMIN`/`FARM_MANAGER` (`90fbe8b`).
- [x] Trên Web UI, ẩn/khóa các thao tác vượt quyền của `STAFF` (quản trị user, sửa trang trại, thao tác chuồng không được gán) (PR #11, `a2b419a`).
- [x] Bổ sung integration test kiểm chứng `STAFF` bị trả `403 FORBIDDEN` khi truy cập chuồng không được gán và khi gửi lệnh/đổi chế độ điều khiển (`StaffHouseScopeIntegrationTests`, pass).
- **DoD:** Automated test phân quyền Backend (`14/14`) & Web (`81/81`) đã pass; còn chờ xác minh thao tác tay trên UI chạy với Backend/MySQL thật.

### `P2-TV2-02` — Hoàn thiện luồng hết hạn token & Readiness endpoint (`DEC-002`)
- [x] Trên Web (`apps/web/src/api/client.ts` & `AuthContext.tsx`): khi API trả `401 UNAUTHORIZED` (token hết hạn/bị thu hồi), tự động xóa phiên local và chuyển về màn hình đăng nhập, không spam request `401` lặp lại (PR #11, `96c1fd8`, `client.test.ts` pass).
- [ ] Bổ sung `POST /api/v1/auth/refresh` (chờ Owner chốt `DEC-002` — hiện giữ access token stateless TTL 3600s).
- [x] Thêm endpoint `GET /api/v1/health/ready` trên Backend kiểm tra kết nối DB (`SELECT 1`, trả `200`/`503`) (PR #12, `085ab00`, `HealthReadinessIntegrationTests` pass).
- **DoD:** Đã pass automated test cho luồng `401` và `/api/v1/health/ready`; còn xác minh thực tế với container MySQL thật.

### `P2-TV2-03` — Vá lỗi form & hiển thị media `PENDING` trên Web UI
- [x] Rà lại toàn bộ form tạo/sửa trên UI khi nối Backend thật (bao gồm form tạo đàn `POST /api/v1/flocks` và các trang CRUD), hiển thị rõ thông báo lỗi chi tiết từ `error.details` của Backend (PR #11, `96c1fd8`, `0a4f8ad`).
- [x] Trên trang **Camera & AI Vision**: với bản ghi media có `status === "PENDING"` hoặc `"FAILED"` (upload dở chưa `/complete`), hiển thị badge trạng thái tương ứng và **không** tự gọi `GET /api/v1/media/{id}/content` (PR #11, `0a4f8ad`; Backend chặn hoàn tất media `FAILED` ở `c225418`).
- **DoD:** Web lint/test/build pass; cần smoke test CRUD tay trên stack thật để xác nhận không còn `422` trên console trình duyệt.

---

## Chặng 2 — Vòng đời dữ liệu & luồng Điều khiển

### `P2-TV2-04` — Dọn bản ghi media `PENDING` quá hạn & chính sách lưu trữ (`DEC-019`)
- [x] Viết scheduled job (`MediaCleanupService`) đánh dấu `FAILED` và dọn orphan object cho các bản ghi `media_files` ở trạng thái `PENDING` quá hạn (mặc định > 60 phút không gọi `/complete`) (PR #12, `e4d673d`, `MediaPendingCleanupIntegrationTests` pass).
- [x] Ghi nhận cấu hình retention cho telemetry/media/AI artifact vào `application.yml` (`RetentionProperties`) và `services/backend/README.md` (PR #12, `e4d673d`, `3e629b3`).
- **DoD:** Đã có và chạy pass integration test `MediaPendingCleanupIntegrationTests`.

### `P2-TV2-05` — Hoàn thiện luồng Khuyến nghị AI → Điều khiển thiết bị (`DEC-015`)
- [x] Kiểm thử tích hợp Backend luồng danh sách khuyến nghị AI, chấp nhận/từ chối ghi `audit_logs` và giữ khóa chế độ/lệnh `AUTOMATIC` trả `422 BUSINESS_RULE_VIOLATION` khi `DEC-015` chưa duyệt (PR #12, `62ed293`, `Wave4bControlReportingAuditIntegrationTests` pass).
- [ ] Kiểm thử end-to-end toàn stack (`AI Risk Evaluation` thật → trang **Điều khiển** → bấm **Chấp nhận** → IoT Simulator/Wokwi nhận lệnh & trả `ACK`) ở Mốc 2 cùng TV1 & TV3.
- [ ] Nếu Owner duyệt `DEC-015`, mở chế độ `AUTOMATIC` kèm kiểm tra safe-state và giới hạn an toàn (hiện đang khóa đúng quy định).
- **DoD:** Integration test Backend đã pass; còn chờ chạy kiểm thử E2E toàn hệ thống ở Mốc 2.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
make backend-format && make backend-lint && cd services/backend && ./mvnw -B clean test
cd apps/web && npm run lint && NODE_OPTIONS="--no-experimental-webstorage" npm test && npm run build
bash scripts/check_standard.sh
```
