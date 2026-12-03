#include "sensors.h"

void DhtSensor::begin() {
    pinMode(_pin, INPUT);
}

SensorReading DhtSensor::readTemperature() {
    // Placeholder: chưa kết nối DHT thật nên trả về STALE.
    // Khi có thiết bị thật, thay bằng Driver C++ đọc qua GPIO.
    return {26.0f, "Cel", SensorState::STALE, millis()};
}

SensorReading DhtSensor::readHumidity() {
    return {65.0f, "%", SensorState::STALE, millis()};
}
