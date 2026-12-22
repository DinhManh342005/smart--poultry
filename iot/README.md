# Smart Poultry — IoT & Simulator (`iot/`)

Thư mục này chứa hợp đồng giao thức IoT v1.0, bản mô phỏng Wokwi chạy kết nối trực tiếp với Backend và bộ khung PlatformIO cho phần cứng ESP32 thật.

Toàn bộ thành phần trong `iot/` tuân theo hợp đồng độc lập tại [`docs/contracts/iot/TELEMETRY_CONTRACT.md`](../docs/contracts/iot/TELEMETRY_CONTRACT.md) và [`docs/contracts/iot/COMMAND_CONTRACT.md`](../docs/contracts/iot/COMMAND_CONTRACT.md). Nghiệp vụ cảnh báo, ngưỡng thú y (`DEC-016`) và chính sách điều khiển (`DEC-015`) nằm ở Backend, không đặt trong firmware/simulator.

## Cấu trúc thư mục và phân vai

| Đường dẫn | Mục đích | Khi nào sử dụng |
|---|---|---|
| `iot/contracts/` | JSON Schema Draft 2020-12 chuẩn v1.0 (`telemetry.schema.json`, `command.schema.json`, `ack.schema.json`) khớp 100% với DTO Backend. | Tham chiếu và kiểm thử hợp đồng payload giữa thiết bị IoT và Backend. |
| `iot/simulator/tv3-wokwi/` | **Bản mô phỏng Wokwi chính thức** (`sketch.ino`, `diagram.json`, `libraries.txt`): ESP32 + 2 cụm cảm biến (`ZONE_A`, `ZONE_B`: DHT22 + MQ2) + quạt `FAN (GPIO26)` + đèn sưởi/úm `HEATER (GPIO27)`, hỗ trợ tái sử dụng phiên TLS Keep-Alive qua Cloudflare Tunnel (`*.trycloudflare.com`) hoặc HTTP LAN, gửi telemetry `POST /api/v1/iot/telemetry` và poll/ACK lệnh điều khiển cho cả quạt (`ESP32_POULTRY_01`) lẫn đèn sưởi (`HEATER_01`). | Demo và kiểm thử tích hợp end-to-end trên trình duyệt Wokwi Web nối về Backend local. |
| `iot/simulator/run_scenario.py` | **CLI Simulator 1-lệnh** (Python chuẩn, không cần cài gói ngoài): chạy 4 kịch bản (`normal`, `overheat`, `cold`, `sensor-fault`), gửi `X-Device-Token` + `ngrok-skip-browser-warning: true`, tự poll/ACK lệnh điều khiển Quạt + Đèn sưởi và mô phỏng Watchdog Safe-State (`DEC-015`). | Tái lập nhanh các kịch bản môi trường và kiểm thử E2E mà không cần mở trình duyệt Wokwi. |
| `iot/simulator/scenarios/` | Định nghĩa các kịch bản kiểm thử chuẩn v1.0 (`normal`, `temperature-rise`, `sensor-disconnect`, `command-ack`). | Đối chiếu kịch bản mô phỏng cảm biến và phản hồi lệnh điều khiển. |
| `iot/firmware/` | **Bộ khung PlatformIO C++17** (`platformio.ini`, `include/`, `src/`) kết hợp `iot/simulator/wokwi.toml` + `iot/simulator/diagram.json`. | Dùng khi biên dịch bằng PlatformIO (`pio run -e esp32dev`) để nạp xuống mạch ESP32 phần cứng thật hoặc chạy Wokwi VS Code Extension từ file `.elf`/`.bin`. |

## Hợp đồng Payload v1.0 (Tóm tắt)

- **Telemetry (`POST /api/v1/iot/telemetry`, header `X-Device-Token`):**
  - Trường bắt buộc: `deviceId`, `houseId`, `messageId`, `measuredAt` (ISO-8601 UTC), `sourceType` (`SIMULATED` | `REAL_OBSERVATION`), `readings[]` (1–20 phần tử).
  - Đơn vị chuẩn: `TEMPERATURE` -> `CEL`, `HUMIDITY` -> `PERCENT`, `AIR_QUALITY` -> `INDEX`, `CO2`/`NH3` -> `PPM`, `LIGHT_INTENSITY` -> `LUX`.
  - Chất lượng đo (`quality`): `GOOD`, `UNCERTAIN`, `BAD` (cảm biến lỗi đọc không phát số đo giả).
- **Command Poll & ACK (`GET /api/v1/devices/{deviceId}/commands/pending` & `POST .../commands/{commandId}/ack`):**
  - Lệnh hỗ trợ: `TURN_ON`, `TURN_OFF`, `SET_SPEED` (`desiredState.speed`: `0..100`), `SET_TARGET`, `CALIBRATE`.
  - Phản hồi ACK: `status` (`ACKNOWLEDGED` | `FAILED`), `actualState`, `failureReason` (bắt buộc khi `FAILED`), `executedAt`.

## Chạy nhanh Wokwi (`iot/simulator/tv3-wokwi/`) với Backend Local

1. Khởi động MySQL và Backend ở cổng `8080` (`mvn spring-boot:run`).
2. Mở tunnel HTTPS cho Wokwi Web:
   ```powershell
   cloudflared tunnel --url http://localhost:8080
   ```
3. Mở project Wokwi với 3 file trong `iot/simulator/tv3-wokwi/` (`sketch.ino`, `diagram.json`, `libraries.txt`), bấm **Start Simulation**.
4. Gõ vào Serial Monitor trên Wokwi:
   - `TOKEN <device-token>` (nếu thiết bị đăng ký có `deviceToken`)
   - `ID ESP32_POULTRY_01 HOUSE_01`
   - `HOST <ten-mien>.trycloudflare.com`
5. Thiết bị sẽ luân phiên gửi dữ liệu `ZONE_A` / `ZONE_B`, tự đồng bộ lại NTP mỗi 60 giây (tránh trôi giờ `STALE` trên Wokwi), tự gửi kèm header `ngrok-skip-browser-warning: true` và luân phiên poll lệnh điều khiển quạt `FAN (GPIO26)` (`ESP32_POULTRY_01`) và đèn sưởi `HEATER (GPIO27)` (`HEATER_01`) qua cùng kết nối TLS Keep-Alive.
6. Các lệnh Serial bổ sung trên Wokwi:
   - `HEATER <deviceCode|OFF>`: đặt mã thiết bị đèn sưởi (mặc định `HEATER_01`) hoặc tắt poll đèn sưởi.
   - `SYNC`: ép đồng bộ lại giờ NTP UTC ngay lập tức.
   - `SAFESTATE`: kích hoạt thử cơ chế an toàn (giữ quạt `50%`, **tắt bắt buộc đèn sưởi**, và báo `safeState: true` trong ACK).
   - `MODE [A|B] <0-6>`: chuyển nhanh kịch bản (`0=NORMAL`, `1=HIGH_TEMP`, `2=ABN_HUM`, `3=LOW_AIR`, `4=ERR`, `5=DISCONNECT`, `6=LOW_TEMP`).

## Chạy nhanh 3 kịch bản mô phỏng 1-lệnh (`P2-TV3-02`)

Dùng `iot/simulator/run_scenario.py` (chỉ dùng thư viện chuẩn Python 3, không cần cài thư viện ngoài). Mặc định trỏ về `http://localhost:8080`, `deviceId=ESP32_POULTRY_01`, `houseId=HOUSE_01`:

1. **Kịch bản 1 — Bình thường (`normal`):** Nhiệt độ `26.5–28.5°C`, độ ẩm `58–66%`, `AIR_QUALITY` `110–150`, `NH3` `8–14 ppm` (test biểu đồ mượt & poll/ACK quạt):
   ```powershell
   python iot/simulator/run_scenario.py --scenario normal --cycles 12 --interval 5
   ```
2. **Kịch bản 2 — Quá nhiệt + NH₃ cao (`overheat`):** Tăng dần từ `31.5°C` → `39.5°C` và `NH3` `18` → `39 ppm` (kích hoạt Alert `WARNING`/`CRITICAL`, AI Anomaly/Forecast và khuyến nghị bật quạt):
   ```powershell
   python iot/simulator/run_scenario.py --scenario overheat --cycles 12 --interval 5
   ```
3. **Kịch bản 3 — Cảm biến lỗi / mất kết nối (`sensor-fault`):** Gửi `quality: "BAD"` (kích hoạt Alert `DATA_QUALITY`) rồi ngắt cảm biến liên tiếp để kích hoạt Watchdog Safe-State:
   ```powershell
   python iot/simulator/run_scenario.py --scenario sensor-fault --cycles 6 --interval 5
   ```

**Đồng bộ theo `Simulation Clock` (`DEC-011` / `P3-TV3-03`) & chạy unit test simulator:**
```powershell
python iot/simulator/run_scenario.py --scenario normal --use-sim-clock --cycles 6 --interval 5
python iot/simulator/run_scenario.py --scenario overheat --cycles 2 --interval 0.5 --dry-run
python iot/simulator/test_simulator.py -v
```

## Bảng trạng thái an toàn (Safe-State Matrix — hỗ trợ `DEC-015` / `P2-TV3-03`)

Khi thiết bị mất kết nối tới Backend quá ngưỡng watchdog (`BACKEND_WATCHDOG_TIMEOUT_MS = 90s`), mất Wi-Fi, hoặc cảm biến lỗi/mất tín hiệu liên tiếp (`SENSOR_FAULT_SAFE_THRESHOLD = 3` chu kỳ), firmware/simulator tự động chuyển cơ cấu chấp hành về trạng thái an toàn và ghi log `[SAFE ]`:

| Loại thiết bị chấp hành | Lỗi mất kết nối Backend / Wi-Fi (> 90s) | Lỗi cảm biến liên tiếp (≥ 3 chu kỳ) | Khởi động lại nguồn (Power-on Reset) | Hết hạn lệnh (`COMMAND_TIMEOUT`) |
|---|---|---|---|---|
| **Quạt thông gió (`FAN`, GPIO26)** | **BẬT ở mức an toàn `50%`** (duy trì lưu thông khí, tránh ngạt nhiệt/NH₃) | **BẬT ở mức an toàn `50%`** | **TẮT (`0%`)** cho tới khi có lệnh hoặc watchdog kích hoạt | Giữ trạng thái hiện tại, từ chối thực thi lệnh quá hạn (`FAILED`) |
| **Đèn sưởi / Úm (`HEATER`, GPIO27)** | **TẮT (`OFF`)** (chống cháy & quá nhiệt không kiểm soát) | **TẮT (`OFF`)** | **TẮT (`OFF`)** | Từ chối thực thi (`FAILED`) |
| **Phun sương / Giàn mát (`MISTING` / `COOLING_PAD`)** | **TẮT (`OFF`)** (tránh ẩm ướt nền chuồng gây bệnh) | **TẮT (`OFF`)** | **TẮT (`OFF`)** | Từ chối thực thi (`FAILED`) |
| **Chiếu sáng (`LIGHT`)** | **Giữ trạng thái hiện tại / TẮT an toàn** | **Giữ trạng thái hiện tại** | **TẮT (`OFF`)** | Từ chối thực thi (`FAILED`) |

Khi kết nối Backend và tín hiệu cảm biến hồi phục bình thường, thiết bị tự thoát Safe-State (`[SAFE ] Thoat SAFE-STATE`) và nhận lại lệnh điều khiển theo đúng `COMMAND_CONTRACT.md`.
