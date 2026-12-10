#pragma once

#include <Arduino.h>

#include "sensors.h"

struct TelemetryMetricInput {
    const char* metric;
    SensorReading reading;
};

// Maps firmware SensorState to TELEMETRY_CONTRACT.md v1.0 quality enum (GOOD | UNCERTAIN | BAD).
const char* sensorStateToQuality(SensorState state);

// Builds the v1.0 telemetry payload defined by iot/contracts/telemetry.schema.json.
// Skips readings in SensorState::ERROR so invalid measurements never emit fake numbers.
// Returns the number of characters written, or -1 when no valid reading is publishable.
int buildTelemetryPayload(char* buffer, size_t bufferSize, const char* deviceId,
                          const char* houseId, const char* zoneId, const char* messageId,
                          const char* measuredAtIso, const char* sourceType,
                          const TelemetryMetricInput* items, size_t itemCount);
