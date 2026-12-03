#pragma once

#include <Arduino.h>

enum class CommandStatus {
    ACCEPTED,
    APPLIED,
    REJECTED,
    FAILED,
    EXPIRED,
};

struct ActuatorCommand {
    const char *commandId;
    const char *command;
    float level;
    uint32_t expiresAtMs;
};

struct ActuatorResult {
    CommandStatus status;
    const char *reason;
};

class RelayActuator {
   public:
    explicit RelayActuator(uint8_t pin, bool failsafeOn) : _pin(pin), _failsafeOn(failsafeOn) {}

    void begin();
    bool isOn() const;
    ActuatorResult apply(const ActuatorCommand &command, uint32_t nowMs);
    void applyFailsafe();

   private:
    uint8_t _pin;
    bool _failsafeOn;
    bool _isOn = false;
    bool _isBusy = false;
};
