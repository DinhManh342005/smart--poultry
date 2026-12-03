#include "actuators.h"

void RelayActuator::begin() {
    pinMode(_pin, OUTPUT);
    digitalWrite(_pin, LOW);
}

bool RelayActuator::isOn() const {
    return digitalRead(_pin) == HIGH;
}

ActuatorResult RelayActuator::apply(const ActuatorCommand &command, uint32_t nowMs) {
    if (command.commandId == nullptr || command.command == nullptr) {
        return {CommandStatus::REJECTED, "missing field"};
    }
    if (nowMs >= command.expiresAtMs) {
        return {CommandStatus::EXPIRED, "command expired"};
    }
    if (_isBusy) {
        return {CommandStatus::REJECTED, "actuator busy"};
    }

    bool on;
    if (strcmp(command.command, "ON") == 0) {
        on = true;
    } else if (strcmp(command.command, "OFF") == 0) {
        on = false;
    } else if (strcmp(command.command, "SET_LEVEL") == 0) {
        on = command.level > 0.0f;
    } else {
        return {CommandStatus::REJECTED, "unsupported command"};
    }

    digitalWrite(_pin, on ? HIGH : LOW);
    _isOn = on;
    _isBusy = true;
    return {CommandStatus::APPLIED, nullptr};
}

void RelayActuator::applyFailsafe() {
    digitalWrite(_pin, _failsafeOn ? HIGH : LOW);
    _isOn = _failsafeOn;
}
