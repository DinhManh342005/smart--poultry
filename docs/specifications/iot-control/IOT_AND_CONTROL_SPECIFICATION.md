# DOC-05 — IoT & Control Specification

## 1. Scope 🎯

Chuẩn hóa việc nhận dữ liệu cảm biến và điều khiển thiết bị mô phỏng. Wokwi/ESP32 là adapter/demo implementation; nghiệp vụ Backend không phụ thuộc trực tiếp vào giao thức riêng của Wokwi.

## 2. Device model 📱

Device metadata tối thiểu:
- `deviceId`
- `deviceCode`
- `houseId`
- `deviceType` (SENSOR, ACTUATOR, GATEWAY)
- `protocol`
- `status`
- `lastSeenAt`
- `configuration`
- `sourceType` (SIMULATED/REAL_OBSERVATION)

Sensor metadata:
- `sensorType` (TEMPERATURE, HUMIDITY, AIR_QUALITY, GAS, ...)
- `unit`
- `validMin`, `validMax` (engineering validation bounds, not animal-care thresholds)
- `samplingInterval`
- `enabled`

Actuator metadata:
- `actuatorType` (FAN, LIGHT, HEATER, ...)
- supported commands/states
- configured safe state
- acknowledgement capability

## 3. Telemetry contract 📡

Payload đề xuất:
```json
{
  "deviceId": "sensor-house-a-01",
  "houseId": "house-a",
  "messageId": "unique-message-id",
  "measuredAt": "2026-12-01T10:15:00Z",
  "sourceType": "SIMULATED",
  "readings": [
    {"metric": "TEMPERATURE", "value": 29.4, "unit": "Cel"},
    {"metric": "HUMIDITY", "value": 68.0, "unit": "%"},
    {"metric": "AIR_QUALITY", "value": 42.0, "unit": "index"}
  ]
}
```

Rules:
- `messageId` supports deduplication.
- `measuredAt` is device measurement time; Backend also records `receivedAt`.
- Unit is explicit and consistent.
- Invalid/missing fields are rejected or quarantined with reason.
- Out-of-order messages must not overwrite a newer latest-state value.
- Freshness is computed from timestamp and configured threshold.

## 4. Connectivity and data quality 📶

Suggested states:
- ONLINE: recent valid message received.
- STALE: no recent message within configured freshness interval.
- OFFLINE: connectivity timeout or explicit disconnect.
- ERROR: malformed or repeated invalid messages.

Keep data quality separate from environmental risk. A sensor being offline is not the same as a high temperature reading.

## 5. Control modes 🎮

### MANUAL
- User with permission sends command.
- Backend validates user, device, state transition and safety bounds.
- Command is dispatched and result recorded.

### AI_ASSISTED
- AI produces recommendation.
- User reviews evidence and accepts/rejects.
- Accepted recommendation becomes a normal command request and passes all control validations.
- Rejected/expired recommendations are recorded.

### AUTOMATIC
- Policy engine evaluates telemetry and eligible AI forecasts.
- No per-command human confirmation is required while mode is enabled.
- Every decision is checked against sensor validity, policy version, safety bounds and device state.
- Manual override is available to authorized user.
- Mode transition and override are audited.

## 6. Control architecture 🏗️

```mermaid
flowchart TD
  T[Telemetry] --> V[Validate freshness and validity]
  V --> P[Policy / Rule Engine]
  A[AI prediction or recommendation] --> P
  P --> S[Safety validation]
  S -->|Allowed| C[Control Service]
  S -->|Blocked| L[Decision log + alert]
  C --> D[Device adapter]
  D --> F[Feedback / acknowledgement]
  F --> Q[Verify final state]
  Q --> H[Command history + audit]
```

AI Service must never call the device adapter or publish actuator commands directly.

## 7. Safety requirements 🛡️

- No automatic action from stale/invalid sensor readings.
- Define per-device safe state and behavior on communication failure before enabling automatic mode.
- Define hard safety bounds separately from normal operating thresholds.
- Use hysteresis/deadband to prevent rapid on/off oscillation.
- Use minimum on/off duration where appropriate.
- Add command timeout and acknowledgement handling.
- Prevent conflicting commands to the same actuator.
- Provide manual override and visible automatic-mode status.
- Record the reason and policy version for every automatic decision.
- Do not copy universal poultry temperature/humidity thresholds into code. Operating thresholds must be configured from validated husbandry references and depend on flock age, house conditions and equipment.

## 8. Proposed policy structure 📋

```json
{
  "policyId": "policy-house-a-v1",
  "houseId": "house-a",
  "enabled": false,
  "mode": "AUTOMATIC",
  "rules": [
    {
      "ruleId": "fan-on-high-temperature",
      "when": {
        "metric": "TEMPERATURE",
        "operator": "GTE",
        "thresholdRef": "configured-threshold"
      },
      "action": {
        "deviceType": "FAN",
        "command": "ON"
      },
      "hysteresis": {
        "offThresholdRef": "configured-lower-threshold"
      }
    }
  ],
  "safety": {
    "requireFreshSensor": true,
    "manualOverrideAllowed": true,
    "commandTimeoutSeconds": 10
  }
}
```

This is a schema illustration, not a validated poultry operating policy.

## 9. Simulator requirements 🎪

Simulator should support:
- Normal stable readings.
- Gradual temperature rise.
- Sudden temperature/humidity change.
- Air-quality deterioration.
- Sensor disconnect.
- Invalid/out-of-range payload.
- Delayed/out-of-order message.
- Actuator acknowledgement success/failure.
- Manual and automatic command visualization.

Every scenario must be reproducible by a named scenario ID or configuration.

## 10. Acceptance criteria ✅

- Valid telemetry is stored and visible.
- Duplicate message is not double-counted.
- Stale/invalid reading is marked and excluded from unsafe control decision.
- Manual command changes simulated device state and is logged.
- AI-assisted command requires explicit user acceptance.
- Automatic mode executes a configured rule without per-command confirmation.
- Sensor failure blocks normal automatic action and triggers configured safe behavior/alert.
- Device timeout is visible and traceable.
- Manual override disables/overrides automatic action according to policy.

## 11. Quy ước lập trình — Firmware ESP32 / Simulator 🔧📶

**Trạng thái:** `PROPOSED` — Tech Lead duyệt trước khi dùng làm điều kiện review bắt buộc. Không thay thế [DOC-00](../../00_PROJECT_GUIDE.md) hay [DOC-10](../../operations/LOCAL_DEVELOPMENT.md).

### 1. Phạm vi và ranh giới 🎯

- `iot/` chứa **firmware** và **simulator**; không chứa nghiệp vụ (alert, policy, control decision) — phần đó thuộc Backend.
- Firmware chỉ: đọc cảm biến, publish telemetry, nhận command, điều khiển actuator, báo acknowledgement/trạng thái.
- Giao thức telemetry/command là hợp đồng độc lập (`contracts/`); firmware và simulator đều phải tuân theo, không tự mở rộng field riêng.
- Wokwi/ESP32 là **adapter demo**; không để logic Backend phụ thuộc API riêng của Wokwi.

### 2. Cấu trúc thư mục 📂

```text
iot/
├── contracts/
│   ├── telemetry.schema.json
│   ├── command.schema.json
│   └── ack.schema.json
├── firmware/
│   ├── platformio.ini
│   ├── include/
│   │   ├── config.h
│   │   ├── sensors.h
│   │   └── actuators.h
│   ├── src/
│   │   ├── main.cpp
│   │   ├── sensors.cpp
│   │   ├── actuators.cpp
│   │   └── telemetry.cpp
│   └── test/
├── simulator/
│   ├── wokwi.toml
│   ├── diagram.json
│   ├── scenarios/
│   │   ├── normal.json
│   │   ├── temperature-rise.json
│   │   └── sensor-disconnect.json
│   └── README.md
└── README.md
```

Quy tắc:
- `contracts/` là nguồn sự thật của payload; đổi schema phải cập nhật cả firmware, simulator và [API Contract](../../contracts/api/API_CONTRACT.md) nếu Backend bị ảnh hưởng.
- `firmware/` dùng PlatformIO (không Arduino IDE project rời). `platformio.ini` pin board + framework version.
- `simulator/scenarios/` mỗi kịch bản một file JSON có `scenarioId` ổn định (xem mục 9 tài liệu gốc).
- Không commit build output (`.pio/`), binary hay file Wokwi sinh tự động.

### 3. Đặt tên 🏷️

| Thành phần | Quy ước | Ví dụ |
|---|---|---|
| File nguồn | snake_case | `telemetry_publisher.cpp` |
| Class / Struct | PascalCase | `DhtSensor`, `RelayActuator` |
| Hàm | camelCase | `readTemperature()`, `publishTelemetry()` |
| Biến / field | camelCase | `measuredAtMs`, `isRelayOn` |
| Hằng số / macro | UPPER_SNAKE | `TELEMETRY_INTERVAL_MS` |
| Header guard | `#pragma once` | — |
| Enum | PascalCase type, UPPER_SNAKE value | `enum class SensorState { OK, STALE, ERROR };` |
| Task FreeRTOS | hậu tố `Task` | `telemetryTask` |
| File kịch bản | kebab-case | `temperature-rise.json` |

- Field JSON theo `contracts/telemetry.schema.json`: `deviceId`, `metric`, `value`, `unit`, `timestamp`, `dataOrigin` (hiện schema dùng camelCase).
- Tên metric/unit viết HOA theo enum hợp đồng (`TEMPERATURE`, `HUMIDITY`, `Cel`, `%`).
- Không đặt tên viết tắt mơ hồ (`tmp`, `val`, `d`); trừ `id`, `ms`, `ip`.

### 4. Quy ước C++ 🟦

- C++17 (`build_flags = -std=gnu++17`); không dùng tính năng ngoài chuẩn nếu framework không hỗ trợ.
- Mỗi module: một cặp `.h`/`.cpp`; header chỉ khai báo, `.cpp` định nghĩa.
- `#pragma once` thay cho include guard truyền thống.
- Không dùng `new`/`delete` trực tiếp; ưu tiên object tĩnh/`std::unique_ptr` hoặc cấp phát một lần khi khởi tạo.
- Không `String` trong đường nóng (telemetry loop); dùng buffer `char[]` có kích thước cố định hoặc `snprintf`.
- Không `delay()` trong task chính/loop — dùng `millis()`/`vTaskDelay` không blocking.
- Không dùng biến global mutable ngoài `config`; trạng thái chia sẻ qua struct có kiểm soát hoặc queue.
- Kiểm tra mọi giá trị trả về của driver cảm biến; lỗi đọc → phát `quality = INVALID`/`STALE`, không gửi số giả.
- Không hardcode WiFi SSID/password/endpoint; đọc từ `config.h` (giá trị local, không commit secret) hoặc build flag.
- Tránh `float` cho tính toán cần chính xác; nhiệt độ/độ ẩm dùng `float` là chấp nhận được nhưng ghi rõ đơn vị.
- Không dùng `printf` debug trong code merge; dùng macro `LOG_*` có thể tắt bằng build flag.

### 5. Luồng telemetry 📡

```text
read sensors → validate range/quality → build payload theo schema
→ publish → chờ ack (nếu có) → ghi log/metric → sleep tới kỳ kế tiếp
```

- Payload **bắt buộc** có: `deviceId`, `metric`, `value`, `unit`, `timestamp`, `dataOrigin` (theo schema hiện hành).
- `dataOrigin` trong firmware mô phỏng = `SIMULATED`; không bao giờ gán `REAL_OBSERVATION` cho dữ liệu sinh giả.
- `timestamp` ISO-8601 UTC; nếu thiếu RTC, ghi thời gian theo clock giả lập và đánh dấu rõ trong simulator.
- Giá trị ngoài `validMin`/`validMax` của cảm biến → không publish như reading hợp lệ; đánh `INVALID`.
- Sampling interval lấy từ config (`DEC-008` chưa chốt) — không hardcode rải rác.
- Publish lỗi: retry có giới hạn + backoff; không retry vô hạn làm nghẽn loop.
- Dedup dựa trên `messageId` (Backend xử lý); firmware nên sinh `messageId` ổn định cho mỗi lần đọc.

### 6. Luồng command và actuator ⚡

- Command nhận từ Backend/adapter: validate `deviceId`, `command`, tham số, thời hạn.
- Kiểm tra an toàn cục bộ (hard bounds, trạng thái hiện tại) **trước** khi tác động actuator; từ chối kèm lý do nếu vi phạm.
- Mọi thay đổi actuator phải phát acknowledgement: `accepted` → `applied`/`failed`, kèm `commandId`.
- Không thực thi command hết hạn (`expiresAt`); trả `EXPIRED`.
- Chống xung đột: một actuator tại một thời điểm chỉ một command đang xử lý; command mới tới khi đang bận → từ chối hoặc xếp hàng theo policy đã chốt.
- Khi mất kết nối: áp **safe state** đã cấu hình (`DEC-015`), không giữ trạng thái nguy hiểm.
- Không để firmware tự quyết định policy nghiệp vụ (ví dụ "bật quạt vì 35°C"); chỉ thực thi command đã được Backend duyệt. Ngoại lệ duy nhất: safe-state fallback cục bộ đã định nghĩa trước.

### 7. Simulator và Wokwi 🎮

- `simulator/diagram.json`: sơ đồ phần cứng; chân GPIO khớp `firmware/include/config.h`.
- `simulator/wokwi.toml`: trỏ tới firmware build; pin đường dẫn tương đối, không tuyệt đối.
- Mỗi kịch bản trong `scenarios/` phải tái lập được bằng `scenarioId` và mô tả trong `simulator/README.md`.
- Kịch bản tối thiểu theo mục 9: normal, temperature rise, sudden change, air-quality drop, sensor disconnect, invalid payload, delayed/out-of-order, ack success/failure, manual/automatic visualization.
- Simulator không được "làm đẹp" dữ liệu: phải phát cả message lỗi/trễ/out-of-order đúng như kịch bản.
- Không đặt logic nghiệp vụ (ngưỡng thú y, policy) trong simulator; chỉ mô phỏng vật lý và truyền thông.

### 8. Bảo mật thiết bị 🔒

- Không commit credential WiFi/MQTT/API key; dùng `config.example.h` + file local bị ignore.
- Nếu có device token (`DEC-007` chưa chốt): không log token, không gửi qua kênh không mã hoá khi triển khai thật.
- Telemetry từ thiết bị không được tin tuyệt đối; Backend vẫn validate schema/range/freshness.
- Không mở cổng debug/OTA công khai trong cấu hình demo.

### 9. Format, build và test ✨🧹

- Format C++ bằng `clang-format` với `.clang-format` ở `iot/firmware/` (LLVM base, `IndentWidth: 4`, `ColumnLimit: 100`).
- Build: `pio run -e <env>`; lỗi warning phải xử lý, không tắt `-w` toàn cục.
- Test logic thuần (validate range, build payload, state machine actuator) bằng PlatformIO Unit Testing trên native env khi khả thi.
- Kiểm thử tích hợp qua Wokwi scenario; ghi lại scenario ID + kết quả quan sát.
- Không tuyên bố "hoạt động" khi chỉ chạy mô phỏng mà chưa ghi rõ là mô phỏng.

### 10. Checklist review nhanh 📋

- [ ] Payload khớp `contracts/telemetry.schema.json`.
- [ ] Không blocking delay trong loop; không `String` trong đường nóng.
- [ ] Lỗi cảm biến → `INVALID`/`STALE`, không gửi số giả.
- [ ] Command có validate + ack + xử lý hết hạn/xung đột.
- [ ] Safe state khi mất kết nối được áp dụng.
- [ ] Không secret trong repo; không logic nghiệp vụ trong firmware.
- [ ] Scenario ID tái lập được; kết quả ghi rõ mô phỏng.