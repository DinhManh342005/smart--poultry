#include "actuators.h"

#include <ArduinoJson.h>
#include <cstring>

const char* commandStatusToString(CommandStatus status) {
    switch (status) {
        case CommandStatus::ACKNOWLEDGED:
            return "ACKNOWLEDGED";
        case CommandStatus::FAILED:
        default:
            return "FAILED";
    }
}

int buildCommandAckPayload(char* buffer, size_t bufferSize, const ActuatorResult& result,
                           const char* executedAtIso) {
    if (buffer == nullptr || bufferSize == 0) {
        return -1;
    }

    JsonDocument doc;
    doc["status"] = commandStatusToString(result.status);

    JsonObject actualState = doc["actualState"].to<JsonObject>();
    actualState["fanOn"] = result.isOn;
    actualState["speed"] = result.speedPercent;

    if (result.status == CommandStatus::FAILED) {
        doc["failureReason"] =
            (result.failureReason != nullptr && result.failureReason[0] != '\0')
                ? result.failureReason
                : "command execution failed";
    }
    if (executedAtIso != nullptr && executedAtIso[0] != '\0') {
        doc["executedAt"] = executedAtIso;
    }

    const size_t written = serializeJson(doc, buffer, bufferSize);
    if (written == 0 || written >= bufferSize) {
        return -1;
    }
    return static_cast<int>(written);
}

void RelayActuator::begin() {
    pinMode(_pin, OUTPUT);
    digitalWrite(_pin, LOW);
    _isOn = false;
    _speedPercent = 0;
}

bool RelayActuator::isOn() const {
    return _isOn;
}

int RelayActuator::speedPercent() const {
    return _speedPercent;
}

ActuatorResult RelayActuator::apply(const ActuatorCommand& command, uint32_t nowMs) {
    if (command.commandId == nullptr || command.commandType == nullptr) {
        return {CommandStatus::FAILED, "missing commandId or commandType", _isOn, _speedPercent};
    }
    if (command.expiresAtMs > 0 && nowMs >= command.expiresAtMs) {
        return {CommandStatus::FAILED, "command expired", _isOn, _speedPercent};
    }
    if (command.idempotencyKey != nullptr && command.idempotencyKey[0] != '\0' &&
        std::strcmp(_lastIdempotencyKey, command.idempotencyKey) == 0) {
        return {CommandStatus::ACKNOWLEDGED, nullptr, _isOn, _speedPercent};
    }

    bool targetOn = _isOn;
    int targetSpeed = _speedPercent;

    if (std::strcmp(command.commandType, "TURN_ON") == 0) {
        targetOn = true;
        targetSpeed = 100;
    } else if (std::strcmp(command.commandType, "TURN_OFF") == 0) {
        targetOn = false;
        targetSpeed = 0;
    } else if (std::strcmp(command.commandType, "SET_SPEED") == 0) {
        if (command.speedPercent < 0 || command.speedPercent > 100) {
            return {CommandStatus::FAILED, "speed out of bounds (0..100)", _isOn, _speedPercent};
        }
        targetSpeed = command.speedPercent;
        targetOn = (targetSpeed > 0);
    } else {
        return {CommandStatus::FAILED, "unsupported commandType", _isOn, _speedPercent};
    }

    digitalWrite(_pin, targetOn ? HIGH : LOW);
    _isOn = targetOn;
    _speedPercent = targetSpeed;

    if (command.idempotencyKey != nullptr && command.idempotencyKey[0] != '\0') {
        std::strncpy(_lastIdempotencyKey, command.idempotencyKey, sizeof(_lastIdempotencyKey) - 1);
        _lastIdempotencyKey[sizeof(_lastIdempotencyKey) - 1] = '\0';
    }

    return {CommandStatus::ACKNOWLEDGED, nullptr, _isOn, _speedPercent};
}

void RelayActuator::applyFailsafe() {
    digitalWrite(_pin, _failsafeOn ? HIGH : LOW);
    _isOn = _failsafeOn;
    _speedPercent = _failsafeOn ? 100 : 0;
}
