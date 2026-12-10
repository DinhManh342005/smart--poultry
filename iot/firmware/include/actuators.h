#pragma once

#include <Arduino.h>

enum class CommandStatus {
    ACKNOWLEDGED,
    FAILED,
};

struct ActuatorCommand {
    const char* commandId;
    const char* commandType;
    const char* idempotencyKey;
    int speedPercent;
    uint32_t expiresAtMs;
};

struct ActuatorResult {
    CommandStatus status;
    const char* failureReason;
    bool isOn;
    int speedPercent;
};

const char* commandStatusToString(CommandStatus status);

// Builds the v1.0 ACK payload defined by iot/contracts/ack.schema.json.
// Returns the number of characters written, or -1 on buffer error.
int buildCommandAckPayload(char* buffer, size_t bufferSize, const ActuatorResult& result,
                           const char* executedAtIso);

class RelayActuator {
   public:
    explicit RelayActuator(uint8_t pin, bool failsafeOn) : _pin(pin), _failsafeOn(failsafeOn) {}

    void begin();
    bool isOn() const;
    int speedPercent() const;
    ActuatorResult apply(const ActuatorCommand& command, uint32_t nowMs);
    void applyFailsafe();

   private:
    uint8_t _pin;
    bool _failsafeOn;
    bool _isOn = false;
    int _speedPercent = 0;
    char _lastIdempotencyKey[65] = {0};
};
