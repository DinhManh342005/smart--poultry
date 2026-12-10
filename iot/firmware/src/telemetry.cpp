#include "telemetry.h"

#include <ArduinoJson.h>
#include <cmath>

const char* sensorStateToQuality(SensorState state) {
    switch (state) {
        case SensorState::OK:
            return "GOOD";
        case SensorState::STALE:
            return "UNCERTAIN";
        case SensorState::ERROR:
        default:
            return "BAD";
    }
}

int buildTelemetryPayload(char* buffer, size_t bufferSize, const char* deviceId,
                          const char* houseId, const char* zoneId, const char* messageId,
                          const char* measuredAtIso, const char* sourceType,
                          const TelemetryMetricInput* items, size_t itemCount) {
    if (buffer == nullptr || bufferSize == 0) {
        return -1;
    }
    if (deviceId == nullptr || houseId == nullptr || messageId == nullptr ||
        measuredAtIso == nullptr || sourceType == nullptr || items == nullptr || itemCount == 0) {
        return -1;
    }

    JsonDocument doc;
    doc["deviceId"] = deviceId;
    doc["houseId"] = houseId;
    if (zoneId != nullptr && zoneId[0] != '\0') {
        doc["zoneId"] = zoneId;
    }
    doc["messageId"] = messageId;
    doc["measuredAt"] = measuredAtIso;
    doc["sourceType"] = sourceType;

    JsonArray readings = doc["readings"].to<JsonArray>();
    size_t validCount = 0;

    for (size_t i = 0; i < itemCount; ++i) {
        const TelemetryMetricInput& item = items[i];
        if (item.metric == nullptr || item.reading.unit == nullptr) {
            continue;
        }
        // Invalid readings must never be published as fake numeric measurements.
        if (item.reading.state == SensorState::ERROR || !std::isfinite(item.reading.value)) {
            continue;
        }

        JsonObject entry = readings.add<JsonObject>();
        entry["metric"] = item.metric;
        entry["value"] = item.reading.value;
        entry["unit"] = item.reading.unit;
        entry["quality"] = sensorStateToQuality(item.reading.state);
        ++validCount;
    }

    if (validCount == 0) {
        return -1;
    }

    const size_t written = serializeJson(doc, buffer, bufferSize);
    if (written == 0 || written >= bufferSize) {
        return -1;
    }
    return static_cast<int>(written);
}
