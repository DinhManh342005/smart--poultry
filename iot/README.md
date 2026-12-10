# Smart Poultry — IoT & Simulator (`iot/`)

Thư mục này chứa hợp đồng giao thức IoT v1.0, bản mô phỏng Wokwi chạy kết nối trực tiếp với Backend và bộ khung PlatformIO cho phần cứng ESP32 thật.

Toàn bộ thành phần trong `iot/` tuân theo hợp đồng độc lập tại [`docs/contracts/iot/TELEMETRY_CONTRACT.md`](../docs/contracts/iot/TELEMETRY_CONTRACT.md) và [`docs/contracts/iot/COMMAND_CONTRACT.md`](../docs/contracts/iot/COMMAND_CONTRACT.md). Nghiệp vụ cảnh báo, ngưỡng thú y (`DEC-016`) và chính sách điều khiển (`DEC-015`) nằm ở Backend, không đặt trong firmware/simulator.

## Cấu trúc thư mục và phân vai

| Đường dẫn | Mục đích | Khi nào sử dụng |
|---|---|---|
| `iot/contracts/` | JSON Schema Draft 2020-12 chuẩn v1.0 (`telemetry.schema.json`, `command.schema.json`, `ack.schema.json`) khớp 100% với DTO Backend. | Tham chiếu và kiểm thử hợp đồng payload giữa thiết bị IoT và Backend. |
| `iot/simulator/tv3-wokwi/` | **Bản mô phỏng Wokwi chính thức** (`sketch.ino`, `diagram.json`, `libraries.txt`): ESP32 + 2 cụm cảm biến (`ZONE_A`, `ZONE_B`: DHT22 + MQ2) + quạt `FAN (GPIO26)`, hỗ trợ tái sử dụng phiên TLS Keep-Alive qua Cloudflare Tunnel (`*.trycloudflare.com`) hoặc HTTP LAN, gửi telemetry `POST /api/v1/iot/telemetry` và poll/ACK lệnh điều khiển `GET .../commands/pending` -> `POST .../ack`. | Demo và kiểm thử tích hợp end-to-end trên trình duyệt Wokwi Web nối về Backend local. |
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
5. Thiết bị sẽ luân phiên gửi dữ liệu `ZONE_A` / `ZONE_B` và poll lệnh điều khiển quạt `FAN (GPIO26)` qua cùng kết nối TLS Keep-Alive.
