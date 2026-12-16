# Nhiệm vụ Phase 2 — TV1 (Mạnh)

- **Vai trò:** AI Service, Hạ tầng Media B2 / Hybrid Runtime & Project Owner
- **Thư mục sở hữu chính:** `services/ai/`, `infra/`, `docs/decisions/`
- **Nhánh Git đề xuất:**
  - `feature/ai-eval-and-thresholds`
  - `fix/infra-health-and-docs`
- **Quyết định liên quan:** `DEC-012`, `DEC-016`, `DEC-017`, `DEC-019` (xem [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md))

---

## Chặng 1 — Vá phần đã hoạt động & chuẩn hóa AI

### `P2-TV1-01` — Gỡ hardcode nhiệt độ `18°C` / `32°C` trong `recommender.py` (`DEC-016`)
- [ ] Thay thế các hằng số cứng `18°C`, `32°C` trong `services/ai/app/pipelines/risk/recommender.py` bằng ngưỡng truyền từ `house_thresholds` của Backend (hoặc cấu hình fallback có version & nguồn trích dẫn chăn nuôi rõ ràng).
- [ ] Cập nhật/bổ sung unit test trong `services/ai/tests/test_risk.py` cho trường hợp ngưỡng tùy chỉnh theo chuồng.
- **DoD:** Không còn hằng số ngưỡng nhiệt độ hardcode không nguồn; `pytest` pass 100%.

### `P2-TV1-02` — Sửa healthcheck AI cho trạng thái `degraded`
- [ ] Cập nhật healthcheck trong `infra/compose.yaml` (hoặc `/internal/v1/health/ready`) để nhận diện đúng trạng thái `degraded` khi thiếu model weights thay vì luôn trả 200 OK (đã ghi nhận tại [03_DECISION_STATUS.md](../../ai-standard/03_DECISION_STATUS.md)).
- [ ] Thêm test kiểm tra trường hợp `ready` trả không-200 khi model chưa sẵn sàng.
- **DoD:** `docker compose ps` phản ánh đúng trạng thái healthy/unhealthy của AI service.

### `P2-TV1-03` — Đánh giá mô hình thực tế & chốt `DEC-012`
- [ ] Chạy 3 script đánh giá trong `services/ai/scripts/`:
  - `evaluate_vision.py` (mAP, precision, recall, counting MAE)
  - `evaluate_anomaly.py` (precision, recall, F1, false alert rate)
  - `evaluate_forecast.py` (rolling MAE/RMSE)
- [ ] Tinh chỉnh confidence threshold YOLO & tham số DBSCAN cụm tụm đàn.
- [ ] Ghi nhận đầy đủ kết quả, phiên bản model, nguồn dataset (ghi rõ dữ liệu công khai/mô phỏng) và giới hạn vào [AI_EVALUATION_REPORT.md](../../specifications/ai/AI_EVALUATION_REPORT.md).
- **DoD:** Báo cáo có số liệu đo thực tế, không dùng số liệu ước lượng.

---

## Chặng 2 — Hạ tầng nhóm & đồng bộ tài liệu quyết định

### `P2-TV1-04` — Hạ tầng chia sẻ B2 & Hybrid Runtime
- [ ] Tạo Application Key Backblaze B2 giới hạn riêng cho bucket `smart-poultry-media-dev` để cấp cho TV2/TV3 khi cần test cloud (không share Master Key).
- [ ] Cập nhật thêm origin ngrok/domain demo vào [infra/b2-cors-rules.json](../../../infra/b2-cors-rules.json) và chạy `./scripts/b2_apply_cors.sh` khi mở demo online.
- **DoD:** TV2 và TV3 đều upload/xem media thành công cả chế độ `local` lẫn `s3`.

### `P2-TV1-05` — Chốt & đồng bộ tài liệu kiến trúc
- [ ] Sau buổi chốt Bước 0 cùng nhóm, cập nhật trạng thái `APPROVED` (nếu đồng ý) trong [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md) và [03_DECISION_STATUS.md](../../ai-standard/03_DECISION_STATUS.md).
- [x] Xử lý trùng mã `ADR-004` & khớp 1-1 ADR ↔ DEC (đã gộp dialect vào `ADR-003-migration-tool.md`, đổi `ADR-005` → `ADR-002-authentication.md`, và thêm check chặn cứng trong `scripts/check_standard.sh`).
- **DoD:** Không còn mâu thuẫn giữa `OPEN_DECISIONS.md`, `03_DECISION_STATUS.md` và các file `ADR-*.md`.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
make ai-lint
cd services/ai && AI_INTERNAL_TOKEN="" NO_PROXY="127.0.0.1,localhost" uv run pytest
bash scripts/check_standard.sh
```
