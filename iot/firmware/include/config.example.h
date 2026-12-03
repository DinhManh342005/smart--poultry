#pragma once

// Copy to config.h and fill in local values. config.h is git-ignored.
// Never commit real credentials, tokens or private endpoints.

#define WIFI_SSID "replace-me"
#define WIFI_PASSWORD "replace-me"

#define BACKEND_BASE_URL "http://localhost:8080"
#define DEVICE_ID "sensor-house-a-01"
#define HOUSE_ID "house-a"

// Sampling interval in milliseconds (DEC-008 is still open; keep it configurable).
#define TELEMETRY_INTERVAL_MS 5000
#define COMMAND_POLL_INTERVAL_MS 2000

// Device data provenance: SIMULATED or REAL_OBSERVATION.
#define DATA_ORIGIN "SIMULATED"

// Local engineering bounds used to reject implausible readings.
#define TEMPERATURE_VALID_MIN_C -10.0f
#define TEMPERATURE_VALID_MAX_C 60.0f
#define HUMIDITY_VALID_MIN_PCT 0.0f
#define HUMIDITY_VALID_MAX_PCT 100.0f

// Safe state applied when connectivity is lost (DEC-015 is still open).
#define FAILSAFE_FAN_ON false
#define FAILSAFE_LIGHT_ON false
#define FAILSAFE_HEATER_ON false
