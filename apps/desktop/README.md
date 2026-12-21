# Smart Poultry Desktop (`apps/desktop/`)

Ứng dụng Desktop đa nền tảng viết bằng **Electron**, bọc trực tiếp bản build giao diện **Spatial Glassmorphism (Light Daylight Glass & Dark Nocturne Glass)** từ `apps/web/` theo chuẩn chung [`.agents/skills/smart-poultry-glass-ui/SKILL.md`](../../.agents/skills/smart-poultry-glass-ui/SKILL.md).

## Tính năng nổi bật (`P3-TV2-03` / `DEC-017`)

- **Dùng chung 100% giao diện `apps/web/`:** đồng bộ hoàn toàn bảng màu kính nổi, bố cục 13 màn hình, nhãn tiếng Việt và phân quyền `ADMIN` / `FARM_MANAGER` / `STAFF` mà không phải nhân bản code giao diện.
- **Đổi địa chỉ máy chủ Backend linh hoạt (`API_BASE_URL`):**
  - Mặc định `http://localhost:8080/api/v1` (có thể truyền qua biến môi trường `API_BASE_URL` hoặc đổi trực tiếp trong app qua menu **Hệ thống → Cấu hình máy chủ Backend…** / phím tắt `Ctrl+,`).
  - Hỗ trợ kiểm tra kết nối trực tiếp tới `/api/v1/health/ready`, tự động thêm header `ngrok-skip-browser-warning: true` khi chạy qua ngrok / Cloudflare Tunnel, và chuyển tiếp mượt các redirect `302` tải media từ Backblaze B2.
- **Khay hệ thống (System Tray):** bấm đóng cửa sổ có thể thu nhỏ về khay hệ thống để tiếp tục giám sát ngầm; chuột phải vào biểu tượng khay để mở nhanh Cảnh báo, đổi cấu hình server, bật/tắt thông báo hoặc thoát ứng dụng.
- **Thông báo hệ điều hành (Native Desktop Notification):** tự động bắn thông báo OS mỗi khi xuất hiện cảnh báo mức **Nguy hiểm (`CRITICAL`)** đang mở (kể cả khi thu nhỏ xuống khay, có khử trùng lặp theo `alertId`); nhấn vào thông báo để bật cửa sổ và nhảy thẳng tới màn hình **Cảnh báo (`#/alerts`)**.
- **Bảo mật & kích thước cửa sổ:**
  - `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`.
  - Chặn popup/điều hướng ngoài ứng dụng (chỉ mở liên kết `http://`/`https://` bằng trình duyệt mặc định của hệ điều hành).
  - Cửa sổ tối thiểu `1200×760` (mặc định `1400×860`).

## Yêu cầu môi trường

- **Node.js >= 22** & `npm`
- Đã cài dependency cho `apps/web/` (`cd apps/web && npm ci`) nếu muốn tự build lại Web bundle.

## Cài đặt & Chạy chế độ phát triển (Dev)

```bash
cd apps/desktop
npm install

# Cách 1 (khuyến nghị): tự đồng bộ bản build mới nhất từ apps/web/dist rồi mở Electron
npm run dev

# Cách 2: trỏ vào server Backend khác bằng biến môi trường
API_BASE_URL="https://<your-tunnel>/api/v1" npm run dev

# Cách 3: chạy hot-reload song song với Vite dev server của apps/web (http://localhost:5173)
WEB_DEV_URL="http://localhost:5173" npm run dev:vite
```

## Kiểm tra chất lượng (Lint, Test & Build)

```bash
cd apps/desktop
npm run lint
npm test
npm run build
```

## Đóng gói bộ cài đặt Windows (`.exe`) & Linux (`.AppImage`)

```bash
cd apps/desktop

# Windows (tạo bộ cài NSIS .exe và bản chạy ngay Portable .exe trong apps/desktop/dist/)
npm run package:win

# Linux (tạo gói .AppImage trong apps/desktop/dist/)
npm run package:linux
```

Hoặc dùng nhanh các mục tiêu tương ứng trong `Makefile` ở thư mục gốc:
- `make desktop-run`
- `make desktop-lint`
- `make desktop-test`
- `make desktop-build`
- `make desktop-package-win`
- `make desktop-package-linux`
