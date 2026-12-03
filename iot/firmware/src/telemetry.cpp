#include "telemetry.h"

#include <ArduinoJson.h>

const char *sensorStateToQuality(SensorState state) {
    switch (state) {
        case SensorState::OK:
            return "VALID";
        case SensorState::STALE:
            return "STALE";
        case SensorState::ERROR:
        default:
            return "INVALID";
    }
}

int buildTelemetryPayload(char *buffer, size_t bufferSize, const char *deviceId,
                          const char *houseId, const char *metric, const SensorReading &reading) {
    if (buffer == nullptr || bufferSize == 0) {
        return -1;
    }
    if (metric == nullptr || reading.unit == nullptr) {
        return -1;
    }

    // Invalid readings must not be published as numeric measurements.
    if (reading.state == SensorState::ERROR) {
        return -1;
    }

    JsonDocument doc;
    doc["deviceId"] = deviceId;
    doc["houseId"] = houseId;
    doc["metric"] = metric;
    doc["value"] = reading.value;
    doc["unit"] = reading.unit;
    doc["timestamp"] = String(reading.measuredAtMs / 1000).c_str();
    doc["quality"] = sensorStateToQuality(reading.state);
    doc["dataOrigin"] = DATA_ORIGIN;

    const size_t written = serializeJson(doc, buffer, bufferSize);
    if (written == 0 || written >= bufferSize) {
        return -1;
    }
    return static_cast<int>(written);
}
