#include <Arduino.h>
#include <cstdio>

#include "actuators.h"
#include "sensors.h"
#include "telemetry.h"

#if __has_include("config.h")
#include "config.h"
#else
#include "config.example.h"
#endif

// PlatformIO firmware skeleton cho phần cứng ESP32 thật, tuân theo hợp đồng v1.0:
//   - iot/contracts/telemetry.schema.json
//   - iot/contracts/command.schema.json
//   - iot/contracts/ack.schema.json
// (Bản mô phỏng đầy đủ 2 zone + HTTPS Cloudflare Tunnel chạy trực tiếp trên Wokwi
//  nằm tại iot/simulator/tv3-wokwi/sketch.ino).

static DhtSensor dht(15);
static RelayActuator fan(26, FAILSAFE_FAN_ON);
static uint32_t lastSendMs = 0;
static uint32_t messageSeq = 0;
static uint8_t consecutiveSensorFaults = 0;
static bool safeStateActive = false;

void setup() {
    Serial.begin(115200);
    delay(500);
    Serial.println(F("smart-poultry-firmware v1.0 (PlatformIO skeleton)"));
    dht.begin();
    fan.begin();
}

void loop() {
    const uint32_t now = millis();
    if (now - lastSendMs >= TELEMETRY_INTERVAL_MS) {
        lastSendMs = now;
        ++messageSeq;

        const SensorReading tempReading = dht.readTemperature();
        const SensorReading humReading = dht.readHumidity();
        if (tempReading.state == SensorState::ERROR && humReading.state == SensorState::ERROR) {
            if (consecutiveSensorFaults < 250) {
                ++consecutiveSensorFaults;
            }
            if (consecutiveSensorFaults >= SENSOR_FAULT_SAFE_THRESHOLD && !safeStateActive) {
                safeStateActive = true;
                fan.applyFailsafe();
                Serial.println(F("[SAFE ] Consecutive sensor fault -> fan failsafe applied"));
            }
            return;
        }
        consecutiveSensorFaults = 0;
        safeStateActive = false;

        const TelemetryMetricInput items[2] = {
            {"TEMPERATURE", tempReading},
            {"HUMIDITY", humReading},
        };

        char messageId[96];
        std::snprintf(messageId, sizeof(messageId), "%s-%s-%lu", DEVICE_ID, ZONE_ID,
                      static_cast<unsigned long>(messageSeq));

        // Khi nạp phần cứng thật có đồng bộ NTP (configTime), thay bằng giờ UTC thực.
        char measuredAtIso[32];
        const unsigned long sec = static_cast<unsigned long>(now / 1000UL);
        std::snprintf(measuredAtIso, sizeof(measuredAtIso), "1970-01-01T%02lu:%02lu:%02luZ",
                      (sec / 3600UL) % 24UL, (sec / 60UL) % 60UL, sec % 60UL);

        char payload[512];
        const int written = buildTelemetryPayload(payload, sizeof(payload), DEVICE_ID, HOUSE_ID,
                                                  ZONE_ID, messageId, measuredAtIso, SOURCE_TYPE,
                                                  items, 2);
        if (written > 0) {
            Serial.println(payload);
        }
    }

    // Không dùng delay() chặn loop; mọi chu kỳ telemetry và command poll đều dùng millis().
}
