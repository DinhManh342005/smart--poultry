# Hướng Dẫn Chạy IoT Miễn Phí Với Public Tunnel

**Mục tiêu:** Cho ESP32 trên Wokwi (free tier) gửi telemetry về Backend local (`localhost:8080`) **không cần Wokwi Private Gateway (trả phí)**.

---

## 🎯 Giải Pháp: Public Tunnel (ngrok / Cloudflare Tunnel)

| Công cụ | Free Tier | Đặc Điểm |
|---------|-----------|----------|
| **ngrok** | ✅ Free | Dễ dùng, URL thay đổi mỗi lần chạy (free tier) |
| **Cloudflare Tunnel (cloudflared)** | ✅ Free vĩnh viễn | URL ổn định hơn, có thể custom domain, không giới hạn băng thông |

> **Khuyến nghị:** Dùng **Cloudflare Tunnel** — hoàn toàn miễn phí, không cần đăng ký tài khoản, URL cố định trong session.

---

## 📋 Yêu Cầu Tiên Quyết

- Docker + Docker Compose đã cài
- Backend đã build được (`docker compose -f infra/compose.yaml build backend`)
- Máy có kết nối internet (để tunnel ra public)

---

## 🚀 Các Bước Thực Hiện

### Bước 1: Khởi Động Backend + MySQL Local

```bash
cd smart-poultry

# Copy env example nếu chưa có
cp infra/.env.example infra/.env
# Chỉnh MYSQL_PASSWORD, JWT_SECRET trong infra/.env

# Khởi động MySQL + Backend
docker compose --env-file infra/.env -f infra/compose.yaml up -d --build mysql backend

# Kiểm tra health
curl http://localhost:8080/api/v1/health
# → {"status":"UP"}
```

---

### Bước 2: Chạy Public Tunnel (Chọn 1 Trong 2)

#### Option A: Cloudflare Tunnel (Khuyên Dùng)

```bash
# Cài cloudflared (Linux/macOS/Windows)
# Linux:
wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared-linux-amd64.deb

# macOS:
brew install cloudflared

# Windows (PowerShell):
# scoop install cloudflared   # hoặc choco, hoặc tải .msi từ GitHub Releases

# Chạy tunnel trỏ về backend local port 8080
cloudflared tunnel --url http://localhost:8080
```

**Output mẫu:**
```text
2026-12-07T10:30:00Z INF Starting tunnel...
2026-12-07T10:30:01Z INF Your quick Tunnel has been created! Visit it at:
https://abc123-def456.trycloudflare.com
```

> **Copy URL `https://xxx.trycloudflare.com`** — dùng cho bước 3.

#### Option B: ngrok

```bash
# Cài ngrok: https://ngrok.com/download
# Hoặc: brew install ngrok / snap install ngrok / choco install ngrok

# Cấu hình authtoken (lấy free tại dashboard.ngrok.com)
ngrok config add-authtoken <YOUR_TOKEN>

# Chạy tunnel
ngrok http 8080
```

**Output mẫu:**
```text
Forwarding  https://xyz789.ngrok-free.app -> http://localhost:8080
```

> **Copy URL `https://xxx.ngrok-free.app`** — dùng cho bước 3.

---

### Bước 3: Cấu Hình Firmware ESP32 (config.local.h)

```bash
cd smart-poultry/iot/firmware/include
cp config.example.h config.local.h
```

**Chỉnh `config.local.h`:**

```cpp
#pragma once

// WiFi của Wokwi simulator (free tier)
#define WIFI_SSID "Wokwi-GUEST"
#define WIFI_PASSWORD ""

// 👇 QUAN TRỌNG: Dùng URL tunnel từ Bước 2
#define BACKEND_BASE_URL "https://abc123-def456.trycloudflare.com"
// Hoặc ngrok: "https://xyz789.ngrok-free.app"

#define DEVICE_ID "sensor-house-a-01"
#define HOUSE_ID "house-a"

#define TELEMETRY_INTERVAL_MS 5000
#define COMMAND_POLL_INTERVAL_MS 2000

#define DATA_ORIGIN "SIMULATED"

#define TEMPERATURE_VALID_MIN_C -10.0f
#define TEMPERATURE_VALID_MAX_C 60.0f
#define HUMIDITY_VALID_MIN_PCT 0.0f
#define HUMIDITY_VALID_MAX_PCT 100.0f

#define FAILSAFE_FAN_ON false
#define FAILSAFE_LIGHT_ON false
#define FAILSAFE_HEATER_ON false
```

> **Lưu ý:** `config.local.h` đã có trong `.gitignore` — không bị commit.

---

### Bước 4: Build Firmware & Chạy Trên Wokwi

#### 4.1 Build firmware (PlatformIO)

```bash
cd smart-poultry/iot/firmware
pio run -e esp32dev
# Output binary: .pio/build/esp32dev/firmware.bin
```

#### 4.2 Mở Wokwi Simulator

1. Mở VS Code → cài extension **Wokwi Simulator**
2. Mở folder `smart-poultry/iot/simulator`
3. Nhấn `F1` → **Wokwi: Start Simulator**
4. Simulator sẽ:
   - Kết nối WiFi `Wokwi-GUEST` (free, không pass)
   - Nạp firmware từ `firmware.bin`
   - Gửi HTTP POST telemetry đến `BACKEND_BASE_URL/api/v1/telemetry`

---

### Bước 5: Xác Nhận Dữ Liệu Vào Backend

```bash
# Xem log backend
docker compose --env-file infra/.env -f infra/compose.yaml logs -f backend

# Hoặc query MySQL trực tiếp
docker compose --env-file infra/.env -f infra/compose.yaml exec mysql \
  mysql -u poultry_app -p smart_poultry -e "SELECT * FROM telemetry ORDER BY received_at DESC LIMIT 10;"
```

**Kết quả mong đợi:** Backend nhận được JSON telemetry từ ESP32 qua tunnel.

---

## 🔧 Troubleshooting

| Vấn De | Nguyên Nhân | Khắc Phục |
|--------|-------------|-----------|
| ESP32 không kết nối WiFi | Wokwi free chỉ hỗ trợ `Wokwi-GUEST` | Đảm bảo `WIFI_SSID = "Wokwi-GUEST"`, `WIFI_PASSWORD = ""` |
| HTTP POST failed / timeout | Tunnel chưa chạy hoặc URL sai | Kiểm tra tunnel còn chạy, copy đúng URL `https://...` |
| Backend trả 401/403 | Thiếu API Key header | Backend hiện tại chưa enforce auth ở endpoint telemetry; nếu có thì thêm `#define IOT_INGESTION_API_KEY "..."` và gửi header `X-Api-Key` |
| SSL certificate error | ESP32 không trust CA của tunnel | Dùng `WiFiClientSecure` + `setInsecure()` cho dev, hoặc nạp CA cert |
| `cloudflared` báo lỗi port | Port 8080 bị chiếm / backend chưa lên | `docker compose ps` check backend healthy, `lsof -i :8080` |

---

## 📌 Lưu Ý Quan Trọng

1. **Tunnel URL thay đổi** mỗi lần restart (ngrok free, cloudflared quick tunnel) → phải update `config.local.h` và rebuild firmware.
2. **Cloudflare Tunnel cố định hơn**: có thể tạo named tunnel + config file để URL không đổi — xem `cloudflared tunnel --help`.
3. **Wokwi Free giới hạn**: không có Private Gateway, không có serial monitor sustained, nhưng đủ cho demo/build stage.
4. **Backend endpoint**: Mặc định telemetry POST đến `/api/v1/telemetry` — kiểm tra `BACKEND_SPECIFICATION.md` hoặc controller mapping.

---

## 🔄 Quy Trình Lặp (Daily Dev)

```bash
# 1. Start backend
cd smart-poultry
docker compose --env-file infra/.env -f infra/compose.yaml up -d mysql backend

# 2. Start tunnel (terminal mới)
cloudflared tunnel --url http://localhost:8080
# Copy URL mới

# 3. Update config.local.h với URL mới
# 4. Rebuild firmware
cd iot/firmware && pio run -e esp32dev

# 5. Run Wokwi simulator
```

---

## 🎓 Mở Rộng Sau Này (Khi Cần)

| Phase | Giải Pháp | Chi Phí |
|-------|-----------|---------|
| Demo cho GV / presentation | Deploy backend lên **Railway/Render/Fly.io free tier** + custom domain | $0 |
| Test trên hardware thật | Mua ESP32 + DHT22 (~100k VNĐ), nạp firmware, kết nối WiFi nhà | ~$5 |
| CI/CD tự động | GitHub Actions build firmware + run Python simulator test | Free |
| Production | VPS riêng + Cloudflare Tunnel named + SSL cert | ~$5-10/tháng |

---

## 📄 Tài Liệu Liên Quan

- `docs/specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md` — Telemetry contract, device model
- `docs/operations/LOCAL_DEVELOPMENT.md` — Local dev workflow
- `iot/firmware/include/config.example.h` — Template config
- `iot/simulator/README.md` — Wokwi scenarios

---

**Cập nhật:** 2026-12-07 — Phiên bản cho giai đoạn Build/PoC miễn phí hoàn toàn.