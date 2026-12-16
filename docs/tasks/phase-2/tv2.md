# Nhiệm vụ Phase 2 — TV2

- **Vai trò:** Backend Core (`services/backend/`) & Web Frontend (`apps/web/`)
- **Thư mục sở hữu chính:** `services/backend/`, `apps/web/`
- **Nhánh Git đề xuất:**
  - `feature/backend-auth-scope-cleanup`
  - `fix/web-e2e-polish`
- **Quyết định liên quan:** `DEC-002`, `DEC-007`, `DEC-009`, `DEC-010`, `DEC-015`, `DEC-019`, `DEC-020` (xem [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

---

## Chặng 1 — Siết phân quyền, ổn định Auth & vá lỗi UI với Backend thật

### `P2-TV2-01` — Phân quyền theo chuồng cho `STAFF` (`DEC-020`)
- [ ] Kiểm tra và siết chặt trên Backend: tài khoản vai trò `STAFF` chỉ được đọc/ghi dữ liệu, xem cảnh báo và gửi lệnh điều khiển trên các chuồng có trong `user_house_assignments`.
- [ ] Trên Web UI, ẩn/khóa các thao tác vượt quyền của `STAFF` (quản trị user, sửa trang trại, thao tác chuồng không được gán).
- [ ] Bổ sung integration test kiểm chứng `STAFF` bị trả `403 FORBIDDEN` khi truy cập chuồng không được gán.
- **DoD:** Test phân quyền `ADMIN` / `FARM_MANAGER` / `STAFF` pass cả Backend lẫn thao tác tay trên UI.

### `P2-TV2-02` — Hoàn thiện luồng hết hạn token & Readiness endpoint (`DEC-002`)
- [ ] Trên Web (`apps/web/src/api/client.ts` & `AuthContext.tsx`): khi API trả `401 UNAUTHORIZED` (token hết hạn/bị thu hồi), tự động xóa phiên local và chuyển về màn hình đăng nhập, không spam request `401` lặp lại.
- [ ] Bổ sung `POST /api/v1/auth/refresh` (nếu Owner chốt triển khai trong `DEC-002`).
- [ ] Thêm endpoint `GET /api/v1/health/ready` trên Backend kiểm tra kết nối DB (khắc phục sai lệch đã ghi ở [03_DECISION_STATUS.md](../../ai-standard/03_DECISION_STATUS.md)).
- **DoD:** Token hết hạn tự đưa về login mượt; `/api/v1/health/ready` trả `200` khi DB sẵn sàng và có integration test.

### `P2-TV2-03` — Vá lỗi form & hiển thị media `PENDING` trên Web UI
- [ ] Rà lại toàn bộ form tạo/sửa trên UI khi nối Backend thật (ưu tiên form tạo đàn `POST /api/v1/flocks` từng gặp `422`), hiển thị rõ thông báo lỗi chi tiết từ `error.details` của Backend.
- [ ] Trên trang **Camera & AI Vision**: với bản ghi media có `status === "PENDING"` hoặc `"FAILED"` (upload dở chưa `/complete`), hiển thị badge trạng thái tương ứng và **không** tự gọi `GET /api/v1/media/{id}/content` (tránh bắn `422` trong console).
- **DoD:** Thao tác CRUD đầy đủ Trang trại → Chuồng → Đàn → Nhật ký → Camera không còn lỗi `422` bất ngờ trên console.

---

## Chặng 2 — Vòng đời dữ liệu & luồng Điều khiển

### `P2-TV2-04` — Dọn bản ghi media `PENDING` quá hạn & chính sách lưu trữ (`DEC-019`)
- [ ] Viết scheduled job (hoặc cleanup service) đánh dấu `FAILED` / dọn các bản ghi `media_files` ở trạng thái `PENDING` quá thời hạn presigned URL (ví dụ > 60 phút không gọi `/complete`).
- [ ] Ghi nhận cấu hình retention cho telemetry/media vào `application.yml` và tài liệu tương ứng.
- **DoD:** Có unit/integration test cho luồng dọn media `PENDING` quá hạn.

### `P2-TV2-05` — Hoàn thiện luồng Khuyến nghị AI → Điều khiển thiết bị (`DEC-015`)
- [ ] Kiểm thử end-to-end luồng `AI Risk Evaluation` → hiển thị khuyến nghị trên trang **Điều khiển** → người dùng bấm **Chấp nhận** (phát lệnh thật sang thiết bị) hoặc **Từ chối** (ghi audit log).
- [ ] Nếu Owner duyệt `DEC-015`, mở chế độ `AUTOMATIC` kèm kiểm tra safe-state và giới hạn an toàn; nếu chưa duyệt, giữ nguyên khóa `AUTOMATIC` kèm thông báo rõ trên UI.
- **DoD:** Toàn bộ quyết định điều khiển (chấp nhận/từ chối/gửi lệnh) đều có bản ghi trong `audit_logs` và hiển thị được trên UI.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
make backend-format && make backend-lint && cd services/backend && ./mvnw -B clean test
cd apps/web && npm run lint && NODE_OPTIONS="--no-experimental-webstorage" npm test && npm run build
bash scripts/check_standard.sh
```
