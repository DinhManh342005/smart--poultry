#pragma once

#include <Arduino.h>

#include "sensors.h"

// Builds the telemetry payload defined by contracts/telemetry.schema.json.
// Returns the number of characters written, or -1 when the reading is not publishable.
int buildTelemetryPayload(char *buffer, size_t bufferSize, const char *deviceId,
                          const char *houseId, const char *metric, const SensorReading &reading);

const char *sensorStateToQuality(SensorState state);
