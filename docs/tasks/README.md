# Nhiệm vụ thành viên — Smart Poultry

Thư mục này quản lý kế hoạch công việc theo từng giai đoạn cho 3 thành viên. Mọi thay đổi về hợp đồng API, schema DB hoặc quyết định kiến trúc đồng bộ với nguồn sự thật trong `docs/` ([API_CONTRACT.md](../contracts/api/API_CONTRACT.md), [OPEN_DECISIONS.md](../decisions/OPEN_DECISIONS.md), [03_DECISION_STATUS.md](../ai-standard/03_DECISION_STATUS.md)).

## 1. Tổng hợp tiến độ các Phase

### Phase 2 — Đã hoàn tất (`v2.0.0`, đã lưu trữ)

| Thành viên | Vai trò chính | Kết quả đã merge vào `main` | Trạng thái |
|---|---|---|---|
| **TV1 — Mạnh** | AI Service, Hạ tầng B2/Hybrid, Project Owner | Ngưỡng động `DEC-016`, healthcheck AI `503` khi `DEGRADED`, fine-tune `YOLO11s` đa chuồng (`mAP@0.5 = 0.9537`), chốt đủ `20/20` `OPEN_DECISIONS` | **Hoàn tất** |
| **TV2 — Đạt** | Backend Core & Web Frontend | Phân quyền `STAFF` theo chuồng (`DEC-020`), auto-logout `401`, `/api/v1/health/ready`, gom Zone trên IoT/HouseDetail (PR #11 & #12) | **Hoàn tất** |
| **TV3 — Thiều** | IoT / ESP32 / Wokwi / Simulator & E2E QA | CLI simulator 1-lệnh, bảng Safe-State Matrix (`watchdog 90s`, `sensor-fault 3 chu kỳ`) & biên bản E2E Phase 2 (PR #14 & #15) | **Hoàn tất** |

### Phase 3 — Hoàn thiện toàn diện (`v1.0.0`, cập nhật `2026-12-27`)

| Thành viên | Trọng tâm Phase 3 | Thư mục sở hữu chính | Chi tiết nhiệm vụ | Trạng thái |
|---|---|---|---|---|
| **TV1 — Mạnh** | Thiết kế lại **Web UI/UX** (Glassmorphism Light/Dark + bố cục gọn), Design System chung & nối `AUTOMATIC` / auto-refresh | `apps/web/`, `docs/` | [phase-3/tv1-manh.md](phase-3/tv1-manh.md) | **Hoàn tất** (UI mới + PR #20 mở khoá `AUTOMATIC` + PR #23 silent auto-refresh) |
| **TV2 — Đạt** | Backend **`AUTOMATIC` (`DEC-015`) + `Simulation Clock` (`DEC-011`)** + **Desktop Electron (`apps/desktop/`)** | `services/backend/`, `apps/desktop/` | [phase-3/tv2.md](phase-3/tv2.md) | **Hoàn tất** (PR #17, #18 & #25 đã merge vào `main`) |
| **TV3 — Thiều** | **Android App (`apps/android/` — Kotlin/Compose)** + nâng cấp Wokwi (`HEATER` GPIO27 + LCD 20×4 + khóa chéo nhiệt) + E2E Phase 3 | `apps/android/`, `iot/`, `docs/quality/` | [phase-3/tv3.md](phase-3/tv3.md) | **Hoàn tất** (PR #16, #19, #21, #22, #23, #24 đã merge vào `main`) |

### Chặng Phát hành (`Release v1.0.0`) & Hoàn thiện Báo cáo *(Đang triển khai — cập nhật `2026-12-29`)*

| Thành viên | Trọng tâm Chặng Phát hành | Thư mục sở hữu chính | Chi tiết nhiệm vụ | Trạng thái |
|---|---|---|---|---|
| **TV1 — Mạnh** | Chỉnh & chèn **2 sơ đồ (`1.1, 2.7`) + 2 ảnh AI (`4.1, 4.2`)** vào báo cáo chung, chốt mục lục/PDF & nghiệm thu gắn tag `v1.0.0` | Báo cáo chung, `docs/`, GitHub Releases | [release/tv1-manh.md](release/tv1-manh.md) | **Đang thực hiện** |
| **TV2 — Đạt** | Tạo CI/CD **`.github/workflows/release.yaml`** đẩy bộ cài **Desktop (`.exe` / `.AppImage`)** lên **GitHub Releases**, cập nhật Downloads `README.md`; chỉnh & chèn **4 sơ đồ (`2.1, 2.4, 3.2, 3.3`) + 5 ảnh (`4.3, 4.5, 4.6, 4.7, 4.9`)** vào báo cáo chung | `.github/workflows/`, `apps/desktop/`, `README.md` | [release/tv2.md](release/tv2.md) | **Đang thực hiện** |
| **TV3 — Thiều** | Đóng gói **Android `.apk`** ghép vào **GitHub Releases**, tổng duyệt demo Wokwi/Simulator; chỉnh & chèn **4 sơ đồ (`2.2, 2.3, 2.5, 2.6`) + 4 ảnh (`3.1, 4.4, 4.8, 4.10`)** vào báo cáo chung | `apps/android/`, `iot/` | [release/tv3.md](release/tv3.md) | **Đang thực hiện** |

## 2. Trạng thái `OPEN_DECISIONS` (20/20 `APPROVED`)

Toàn bộ **20/20 quyết định (`DEC-001` → `DEC-020`)** đã được Project Owner chốt `APPROVED` tại [OPEN_DECISIONS.md](../decisions/OPEN_DECISIONS.md) và [03_DECISION_STATUS.md](../ai-standard/03_DECISION_STATUS.md).

## 3. Cổng kiểm tra bắt buộc trước khi mở PR

- Backend: `make backend-lint && make backend-test`
- AI Service: `make ai-lint && cd services/ai && AI_INTERNAL_TOKEN="" NO_PROXY="127.0.0.1,localhost" uv run pytest`
- Web: `cd apps/web && npm run lint && NODE_OPTIONS="--no-experimental-webstorage" npm test && npm run build`
- Desktop: `cd apps/desktop && npm run lint && npm test`
- IoT Simulator: `NO_PROXY="127.0.0.1,localhost" python3 iot/simulator/test_simulator.py`
- Android: `cd apps/android && ./gradlew testDebugUnitTest assembleDebug`
- Chuẩn repo: `bash scripts/check_standard.sh`
