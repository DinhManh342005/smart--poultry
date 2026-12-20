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
- [x] Thay thế toàn bộ hằng số cứng trong `services/ai/app/pipelines/risk/recommender.py` bằng ngưỡng truyền từ `house_thresholds` của Backend và cấu hình fallback có version + nguồn trích dẫn chăn nuôi (`DEFAULT_FALLBACK_THRESHOLD_VERSION`, `DEFAULT_FALLBACK_THRESHOLD_SOURCE` trong `services/ai/app/core/config.py`, đồng bộ vào cảnh báo `FALLBACK_THRESHOLDS_USED`).
- [x] Cập nhật/bổ sung unit test trong `services/ai/tests/test_risk.py` cho trường hợp ngưỡng tùy chỉnh theo chuồng (chuồng úm vs chuồng vỗ béo) và kiểm tra metadata cảnh báo fallback.
- **DoD:** Không còn hằng số ngưỡng nhiệt độ hardcode không nguồn; `pytest` pass 100% (`20/20`).

### `P2-TV1-02` — Sửa healthcheck AI cho trạng thái `degraded`
- [x] Cập nhật `/internal/v1/health/ready` trả `503 Service Unavailable` với `ready: false, status: "DEGRADED"` khi thiếu model weights, và cập nhật healthcheck trong `infra/compose.yaml` trỏ sang `/internal/v1/health/ready` (đã ghi nhận tại [03_DECISION_STATUS.md](../../ai-standard/03_DECISION_STATUS.md)).
- [x] Thêm test kiểm tra trường hợp `ready` trả `503` khi model chưa sẵn sàng (`test_readiness_returns_503_when_model_is_degraded` trong `services/ai/tests/test_health.py`).
- **DoD:** `docker compose ps` phản ánh đúng trạng thái healthy/unhealthy của AI service.

### `P2-TV1-03` — Đánh giá mô hình thực tế & chốt `DEC-012`
- [x] Chạy lại đủ 3 script đánh giá trong `services/ai/scripts/` (ngày `2026-12-20`, cài `uv sync --extra eval` với `pycocotools` + `statsmodels`):
  - `evaluate_vision.py` (`mAP@0.5 = 0.8185`, `mAP@0.5:0.95 = 0.7032`, `MAE = 5.47` ở `conf=0.25`)
  - `evaluate_anomaly.py` (`Ensemble Recall = 1.0000` / `0.9667`, bắt `14/14` đoạn sự cố; `Stat Best F1 = 0.6154` / `0.4348`)
  - `evaluate_forecast.py` (`chronos_bolt_tiny` thắng toàn diện: `TEMP MAE = 0.1980°C`, `HUM MAE = 0.7058%`)
- [x] Fine-tune lại `YOLO11s` đa chuồng (`smart-poultry-yolov11s-multibarn-v2`, `imgsz=960`, `conf=0.35`, 4.327 ảnh sạch từ 3 chuồng GEL + Aziz + Kipster) đạt **`mAP@0.5 = 0.9537`**, triệt tiêu nhận nhầm máng ăn đỏ trên `test_coop_normal.jpg`, và kiểm chứng tham số DBSCAN (`eps_norm = 0.10`, `min_samples = 4`).
- [x] Ghi nhận đầy đủ kết quả, phiên bản model, nguồn dataset (`PUBLIC_DATASET` / `SIMULATED`) và giới hạn vào [AI_EVALUATION_REPORT.md](../../specifications/ai/AI_EVALUATION_REPORT.md). *(Lưu ý: trạng thái `DEC-012` trong `OPEN_DECISIONS.md` chờ Owner xác nhận chốt sang `APPROVED` ở `P2-TV1-05`.)*
- **DoD:** Báo cáo có số liệu đo thực tế, không dùng số liệu ước lượng.

---

## Chặng 2 — Hạ tầng nhóm & đồng bộ tài liệu quyết định

### `P2-TV1-04` — Hạ tầng chia sẻ B2 & Hybrid Runtime *(Tùy chọn khi mở demo online)*
- [x] Chốt chế độ chạy nhóm: TV2 & TV3 chạy local bằng `MEDIA_STORAGE_TYPE=local` (không cần share key B2); chỉ tạo Application Key B2 giới hạn bucket `smart-poultry-media-dev` và thêm origin ngrok vào [infra/b2-cors-rules.json](../../../infra/b2-cors-rules.json) khi cần demo online chung.
- **DoD:** TV2 và TV3 đều upload/xem media thành công cả chế độ `local` lẫn `s3`.

### `P2-TV1-05` — Chốt & đồng bộ tài liệu kiến trúc
- [x] Owner chốt và cập nhật 12 quyết định Phase 2 (`DEC-002, 005, 006, 007, 008, 009, 010, 012, 016, 017, 019, 020`) sang `APPROVED` (tổng **18/20 `APPROVED`**, giữ `OPEN` cho `DEC-011` và `DEC-015` chờ TV3) trong [OPEN_DECISIONS.md](../../decisions/OPEN_DECISIONS.md) và [03_DECISION_STATUS.md](../../ai-standard/03_DECISION_STATUS.md).
- [x] Xử lý trùng mã `ADR-004` & khớp 1-1 ADR ↔ DEC (đã gộp dialect vào `ADR-003-migration-tool.md`, đổi `ADR-005` → `ADR-002-authentication.md`, và thêm check chặn cứng trong `scripts/check_standard.sh`).
- **DoD:** Không còn mâu thuẫn giữa `OPEN_DECISIONS.md`, `03_DECISION_STATUS.md` và các file `ADR-*.md`.

---

## Kiểm tra bắt buộc trước khi mở PR
```bash
make ai-lint
cd services/ai && AI_INTERNAL_TOKEN="" NO_PROXY="127.0.0.1,localhost" uv run pytest
bash scripts/check_standard.sh
```
