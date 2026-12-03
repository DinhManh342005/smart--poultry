#include <Arduino.h>

#include "actuators.h"
#include "sensors.h"
#include "telemetry.h"

// Skeleton firmware. Kết nối real sẽ bổ sung theo DEC-006 (HTTP/MQTT).
// Tên thiết bị/house lấy từ config.h, không hardcode vào main.cpp.

static DhtSensor dht(15);
static RelayActuator fan(26, FAILSAFE_FAN_ON);
static uint32_t lastSendMs = 0;

void setup() {
    Serial.begin(115200);
    delay(500);
    Serial.println(F("smart-poultry-firmware skeleton"));
    dht.begin();
    fan.begin();
}

void loop() {
    const uint32_t now = millis();
    if (now - lastSendMs >= TELEMETRY_INTERVAL_MS) {
        lastSendMs = now;

        SensorReading temp = dht.readTemperature();
        char buffer[128];
        const int written = buildTelemetryPayload(buffer, sizeof(buffer), DEVICE_ID,
                                                  HOUSE_ID, "TEMPERATURE", temp);
        if (written > 0) {
            Serial.println(buffer);
        }

        // Lệnh actuator sẽ được poll từ Backend (DEC-006), còn chưa kết nối.
    }

    // Không dùng delay() để chặn loop; xử lý chờ bằng millis() ở đây khi cần.
}
