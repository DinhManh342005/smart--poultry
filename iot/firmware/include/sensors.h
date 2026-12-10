#pragma once

#include <Arduino.h>

enum class SensorState {
    OK,
    STALE,
    ERROR,
};

struct SensorReading {
    float value;
    const char* unit;
    SensorState state;
    uint32_t measuredAtMs;
};

bool isWithinEngineeringBounds(float value, float minValid, float maxValid);

class DhtSensor {
   public:
    explicit DhtSensor(uint8_t pin) : _pin(pin) {}

    void begin();
    SensorReading readTemperature();
    SensorReading readHumidity();

   private:
    uint8_t _pin;
    uint32_t _lastReadMs = 0;
};
