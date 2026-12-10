#include "sensors.h"

#include <cmath>

#if __has_include("config.h")
#include "config.h"
#else
#include "config.example.h"
#endif

bool isWithinEngineeringBounds(float value, float minValid, float maxValid) {
    return std::isfinite(value) && value >= minValid && value <= maxValid;
}

void DhtSensor::begin() {
    pinMode(_pin, INPUT);
}

SensorReading DhtSensor::readTemperature() {
    _lastReadMs = millis();
    // Placeholder cho skeleton phần cứng thật: khi gắn cảm biến DHT22 thật qua GPIO,
    // thay giá trị mẫu bằng driver C++ và kiểm tra ngưỡng kỹ thuật cảm biến.
    const float sampleC = 26.0f;
    if (!isWithinEngineeringBounds(sampleC, TEMPERATURE_VALID_MIN_C, TEMPERATURE_VALID_MAX_C)) {
        return {0.0f, "CEL", SensorState::ERROR, _lastReadMs};
    }
    return {sampleC, "CEL", SensorState::STALE, _lastReadMs};
}

SensorReading DhtSensor::readHumidity() {
    _lastReadMs = millis();
    const float samplePct = 65.0f;
    if (!isWithinEngineeringBounds(samplePct, HUMIDITY_VALID_MIN_PCT, HUMIDITY_VALID_MAX_PCT)) {
        return {0.0f, "PERCENT", SensorState::ERROR, _lastReadMs};
    }
    return {samplePct, "PERCENT", SensorState::STALE, _lastReadMs};
}
