# Public Tunnel — Cơ Chế Chi Tiết

---

## 🎯 Vấn Đề Cốt Lõi

```
┌─────────────────────────────────────────────────────────────────┐
│                    KIẾN TRÚC HIỆN TẠI                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────────┐         ❌ KHÔNG KẾT NỐI ĐƯỢC          ┌──────────────┐
│   │  Wokwi Sim   │ ──────►  (ESP32 trong browser)          │  Backend     │
│   │  (Cloud)     │         Không truy cập được             │  localhost:  │
│   └──────────────┘         localhost của máy bạn            │  8080        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Tại sao không kết nối được?**
- Wokwi Simulator chạy trên **server của Wokwi** (cloud)
- Backend của bạn chạy trên **localhost (127.0.0.1)** của máy cá nhân
- `localhost` chỉ có nghĩa là "máy hiện tại" — máy của Wokwi không phải máy của bạn
- Tường lửa / NAT / router chặn kết nối từ internet vào máy cá nhân

---

## 🔧 Giải Pháp: Public Tunnel

```
┌─────────────────────────────────────────────────────────────────┐
│                    KIẾN TRÚC VỚI TUNNEL                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────────┐         HTTPS PUBLIC URL           ┌──────────────┐
│   │  Wokwi Sim   │ ─────────────────────────────────► │  Tunnel      │
│   │  (Cloud)     │     https://abc.trycloudflare.com  │  Server      │
│   └──────────────┘                                    │  (Cloud)     │
│                                                        └──────┬───────┘
│                                                               │
│                                                               │ Encrypted
│                                                               │ TCP Tunnel
│                                                               ▼
│                                                        ┌──────────────┐
│                                                        │  cloudflared │
│                                                        │  (Local)     │
│                                                        └──────┬───────┘
│                                                               │
│                                                               │ HTTP Local
│                                                               ▼
│                                                        ┌──────────────┐
│                                                        │  Backend     │
│                                                        │  localhost:  │
│                                                        │  8080        │
│                                                        └──────────────┘
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 3 Thành Phần Chính

| Thành phần | Vai trò | Chạy ở đâu |
|------------|---------|------------|
| **Tunnel Client** (`cloudflared`, `ngrok`) | Mở kết nối **outbound** từ máy bạn lên Tunnel Server | Máy local (laptop/dev box) |
| **Tunnel Server** (Cloudflare/ngrok infrastructure) | Nhận request public, forward qua tunnel đã thiết lập | Cloud (managed by provider) |
| **Public URL** (`https://xxx.trycloudflare.com`) | Địa chỉ công khai mà ESP32/Wokwi gọi tới | DNS của provider |

---

## 🔄 Luồng Request Chi Tiết

```
BƯỚC 1: KHỞI TẠO TUNNEL (Chạy 1 lần khi dev)
────────────────────────────────────────────
$ cloudflared tunnel --url http://localhost:8080

┌─────────────────┐     Outbound HTTPS (port 443)      ┌──────────────────┐
│  Your Machine   │ ─────────────────────────────────► │  Cloudflare Edge │
│  (cloudflared)  │  ←── Persistent WebSocket/QUIC ─── │  (Tunnel Server) │
└─────────────────┘                                    └────────┬─────────┘
                                                                 │
                                              Assigns public hostname
                                              https://abc123.trycloudflare.com
                                              (Points to this tunnel connection)


BƯỚC 2: ESP32 GỬI TELEMETRY
────────────────────────────────────────────
ESP32 (trên Wokwi)                                    Your Machine
──────────────────────────────────────────────────────────────────────►
│                                                                     │
│  POST https://abc123.trycloudflare.com/api/v1/telemetry            │
│  Headers: Content-Type: application/json                           │
│  Body: {"deviceId": "...", "readings": [...]}                      │
│                                                                     │
┌─────────────────────────────────────────────────────────────────────┐
│  DNS Resolution: abc123.trycloudflare.com → Cloudflare Edge IP     │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Cloudflare Edge nhận request                                       │
│  → Nhận diện hostname → Tunnel connection đã establish              │
│  → Forward request qua tunnel (WebSocket/QUIC)                      │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│  cloudflared (local) nhận request từ tunnel                         │
│  → Chuyển thành HTTP local: POST http://localhost:8080/api/v1/telemetry
│  → Gửi đến Backend container (port 8080)                            │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Backend xử lý request → Trả response 200 OK                        │
│  → Response đi ngược lại qua tunnel → Cloudflare Edge → ESP32       │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🆚 So Sánh: ngrok vs Cloudflare Tunnel

| Tiêu Chí | ngrok (Free) | Cloudflare Tunnel (cloudflared) |
|----------|--------------|----------------------------------|
| **Chi phí** | Free tier (giới hạn) | **Hoàn toàn miễn phí** |
| **URL** | `https://xxx.ngrok-free.app` (đổi mỗi lần chạy) | `https://xxx.trycloudflare.com` (đổi mỗi lần chạy quick tunnel) |
| **Custom domain** | ❌ Cần paid | ✅ Free (cần domain riêng + DNS) |
| **Băng thông** | 1 GB/tháng free | **Unlimited** |
| **Kết nối** | HTTP/HTTPS | HTTP/HTTPS + TCP (SSH, DB...) |
| **Cài đặt** | Binary đơn giản | Binary đơn giản |
| **Auth** | Cần authtoken (free account) | **Không cần tài khoản** cho quick tunnel |
| **TLS/SSL** | Tự động | Tự động (Cloudflare cert) |
| **Giới hạn session** | 2h/session free | Không giới hạn |

> **Tại sao khuyên dùng Cloudflare Tunnel:**
> - Không cần đăng ký tài khoản cho quick tunnel
> - Băng thông không giới hạn (quan trọng khi test IoT gửi liên tục)
> - TLS cert tự động từ Cloudflare (ESP32 tin cậy CA của Cloudflare)
> - Dễ mở rộng thành named tunnel sau này (URL cố định)

---

## 🔐 Bảo Mật & TLS

### TLS Termination

```
ESP32 (Client)                           Your Machine
────────────────────────────────────────────────────────────►
│                                                                   │
│  TLS 1.2/1.3 Handshake với *.trycloudflare.com                   │
│  ✅ Cert hợp lệ (Cloudflare CA)                                   │
│  ✅ ESP32 tin cậy (root CA có sẵn trong Arduino/ESP-IDF)         │
│                                                                   │
┌───────────────────────────────────────────────────────────────────┐
│  Cloudflare Edge: TLS Termination                                 │
│  → Giải mã HTTPS → HTTP plain                                     │
│  → Forward qua tunnel đã mã hoá (WebSocket/QUIC + TLS)           │
└───────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌───────────────────────────────────────────────────────────────────┐
│  cloudflared local: Giải mã tunnel → HTTP plain                  │
│  → Gửi HTTP (không TLS) đến localhost:8080                        │
└───────────────────────────────────────────────────────────────────┘
```

### Lưu Ý Bảo Mật Dev

| Rủi ro | Mức độ | Khắc phục |
|--------|--------|-----------|
| Ai có URL tunnel → gọi được API local | **Thấp** (dev only) | Chỉ chạy khi dev, tắt khi xong; URL random mỗi lần |
| Traffic plain HTTP local | **Thấp** (localhost) | Chỉ trong machine, không ra card mạng |
| Tunnel server thấy traffic | **Thấp** | Chỉ dev data, không production secret |
| DNS leak | **Rất thấp** | Cloudflare DNS over HTTPS mặc định |

> **Production:** Dùng **Named Tunnel** + **Cloudflare Access** (Zero Trust) + **mTLS** + **WAF rules** — hoàn toàn khác flow dev này.

---

## 🛠️ Cloudflare Tunnel — Chi Tiết Kỹ Thuật

### Quick Tunnel (Dùng cho dev — như hướng dẫn)

```bash
# Mở terminal, chạy foreground
cloudflared tunnel --url http://localhost:8080

# Output:
# 2026-12-07T10:30:01Z INF Your quick Tunnel has been created! Visit it at:
# https://random-name.trycloudflare.com
```

**Đặc điểm:**
- Không cần config file
- Không cần tài khoản Cloudflare
- URL random mỗi lần chạy
- Process chạy foreground (Ctrl+C để dừng)
- Tunnel type: **TryCloudflare** (ephemeral)

### Named Tunnel (Cho staging/demo ổn định)

```bash
# 1. Login (1 lần)
cloudflared tunnel login
# → Mở browser, authorize, chọn domain

# 2. Tạo tunnel
cloudflared tunnel create smart-poultry-dev
# → Tạo credentials file ~/.cloudflared/<UUID>.json

# 3. Cấu hình config.yml
cat > ~/.cloudflared/config.yml <<EOF
tunnel: <UUID>
credentials-file: ~/.cloudflared/<UUID>.json
ingress:
  - hostname: iot-dev.yourdomain.com
    service: http://localhost:8080
  - service: http_status:404
EOF

# 4. Chạy tunnel (có thể chạy background/service)
cloudflared tunnel run smart-poultry-dev
```

**Đặc điểm:**
- URL cố định: `https://iot-dev.yourdomain.com`
- Cần domain riêng + DNS trỏ về Cloudflare
- Chạy được as systemd service / Docker container
- Phục vụ demo cho GV, presentation dài ngày

---

## 🐛 Debug & Troubleshooting Tunnel

### Kiểm Tra Tunnel Đang Hoạt Động

```bash
# 1. Test từ local (bypass tunnel)
curl http://localhost:8080/api/v1/health

# 2. Test qua tunnel public
curl https://abc123.trycloudflare.com/api/v1/health

# 3. Xem log cloudflared (terminal chạy tunnel)
# 2026-12-07T10:30:15Z INF GET /api/v1/health 200 12ms
```

### ESP32 Không Kết Nối Được

```cpp
// Thêm debug vào firmware
#include <WiFiClientSecure.h>

WiFiClientSecure client;
client.setInsecure();  // DEV ONLY: bỏ qua cert verify
// Hoặc nạp CA cert của Cloudflare

HTTPClient http;
http.begin(client, "https://abc123.trycloudflare.com/api/v1/telemetry");
int httpCode = http.POST(payload);
Serial.printf("HTTP Code: %d\n", httpCode);
if (httpCode > 0) Serial.println(http.getString());
else Serial.println(http.errorToString(httpCode));
```

| Lỗi ESP32 | Nguyên nhân | Fix |
|-----------|-------------|-----|
| `-1` / `HTTPC_ERROR_CONNECTION_REFUSED` | Sai URL / tunnel không chạy | Check URL, tunnel process |
| `-11` / `HTTPC_ERROR_SSL_HANDSHAKE` | ESP32 không trust cert | `client.setInsecure()` hoặc nạp CA |
| `-301` / `HTTPC_ERROR_READ_TIMEOUT` | Backend xử lý quá lâu / tunnel lag | Tăng timeout, check backend log |
| `301/302 Redirect` | Cloudflare challenge / bot check | Đảm bảo dùng HTTPS, không phải HTTP |

### Tunnel Mất Kết Nối

```bash
# Cloudflared tự reconnect, nhưng nếu mất hẳn:
# 1. Check internet
ping 1.1.1.1

# 2. Restart tunnel
Ctrl+C → chạy lại lệnh

# 3. URL sẽ thay đổi → update config.local.h → rebuild firmware
```

---

## 📊 So Sánh Với Private IoT Gateway (Wokwi Paid)

| Đặc Điểm | Wokwi Private Gateway | Public Tunnel (Free) |
|----------|----------------------|---------------------|
| **Chi phí** | $20+/tháng (Pro plan) | **$0** |
| **Kết nối** | Wokwi → Localhost trực tiếp | Wokwi → Cloud → Localhost |
| **Độ trễ** | Thấp (direct) | Thêm ~50-200ms (qua cloud) |
| **Setup** | Bật toggle trong Wokwi | Chạy 1 lệnh terminal |
| **URL** | `http://host.wokwi.internal:8001` | `https://xxx.trycloudflare.com` |
| **TLS** | Không (local HTTP) | Có (HTTPS end-to-end) |
| **Giới hạn** | Chỉ Pro account | Unlimited |
| **Phù hợp** | Production-like local test | Dev, PoC, Demo, Học tập |

> **Kết luận:** Ở giai đoạn **Build/PoC**, Public Tunnel **đủ dùng hoàn toàn**, tiết kiệm chi phí 100%.

---

## 🎓 Mở Rộng: Tunnel Cho Các Service Khác

```bash
# Tunnel nhiều port cùng lúc
cloudflared tunnel --url http://localhost:8080 --url http://localhost:8000 --url http://localhost:5173

# Output:
# https://abc.trycloudflare.com  -> http://localhost:8080 (Backend)
# https://def.trycloudflare.com  -> http://localhost:8000 (AI Service)
# https://ghi.trycloudflare.com  -> http://localhost:5173 (Web)
```

Hoặc dùng **config file** cho named tunnel multi-service.

---

## 📚 Tham Khảo

- [Cloudflare Tunnel Docs](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/)
- [cloudflared GitHub](https://github.com/cloudflare/cloudflared)
- [TryCloudflare Quick Tunnels](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/get-started/create-local-tunnel/)
- [ngrok Docs](https://ngrok.com/docs)
- [ESP32 HTTPS Client Example](https://github.com/espressif/arduino-esp32/tree/master/libraries/WiFiClientSecure/examples/HTTPSRequest)

---

**Tóm gọn:** Public Tunnel = **Đường hầm mã hoá** từ internet public vào `localhost` của bạn, dùng client nhẹ (`cloudflared`) chạy trên máy dev — **miễn phí, không cần public IP, không cần port forwarding, không cần router config**.