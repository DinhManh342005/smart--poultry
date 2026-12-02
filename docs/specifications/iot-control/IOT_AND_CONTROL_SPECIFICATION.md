# DOC-05 — IoT & Control Specification

## 1. Scope

Chuẩn hóa việc nhận dữ liệu cảm biến và điều khiển thiết bị mô phỏng. Wokwi/ESP32 là adapter/demo implementation; nghiệp vụ Backend không phụ thuộc trực tiếp vào giao thức riêng của Wokwi.

## 2. Device model

Device metadata tối thiểu:
- `deviceId`
- `deviceCode`
- `houseId`
- `deviceType` (SENSOR, ACTUATOR, GATEWAY)
- `protocol`
- `status`
- `lastSeenAt`
- `configuration`
- `sourceType` (SIMULATED/REAL_OBSERVATION)

Sensor metadata:
- `sensorType` (TEMPERATURE, HUMIDITY, AIR_QUALITY, GAS, ...)
- `unit`
- `validMin`, `validMax` (engineering validation bounds, not animal-care thresholds)
- `samplingInterval`
- `enabled`

Actuator metadata:
- `actuatorType` (FAN, LIGHT, HEATER, ...)
- supported commands/states
- configured safe state
- acknowledgement capability

## 3. Telemetry contract

Payload đề xuất:
```json
{
  "deviceId": "sensor-house-a-01",
  "houseId": "house-a",
  "messageId": "unique-message-id",
  "measuredAt": "2026-12-01T10:15:00Z",
  "sourceType": "SIMULATED",
  "readings": [
    {"metric": "TEMPERATURE", "value": 29.4, "unit": "Cel"},
    {"metric": "HUMIDITY", "value": 68.0, "unit": "%"},
    {"metric": "AIR_QUALITY", "value": 42.0, "unit": "index"}
  ]
}
```

Rules:
- `messageId` supports deduplication.
- `measuredAt` is device measurement time; Backend also records `receivedAt`.
- Unit is explicit and consistent.
- Invalid/missing fields are rejected or quarantined with reason.
- Out-of-order messages must not overwrite a newer latest-state value.
- Freshness is computed from timestamp and configured threshold.

## 4. Connectivity and data quality

Suggested states:
- ONLINE: recent valid message received.
- STALE: no recent message within configured freshness interval.
- OFFLINE: connectivity timeout or explicit disconnect.
- ERROR: malformed or repeated invalid messages.

Keep data quality separate from environmental risk. A sensor being offline is not the same as a high temperature reading.

## 5. Control modes

### MANUAL
- User with permission sends command.
- Backend validates user, device, state transition and safety bounds.
- Command is dispatched and result recorded.

### AI_ASSISTED
- AI produces recommendation.
- User reviews evidence and accepts/rejects.
- Accepted recommendation becomes a normal command request and passes all control validations.
- Rejected/expired recommendations are recorded.

### AUTOMATIC
- Policy engine evaluates telemetry and eligible AI forecasts.
- No per-command human confirmation is required while mode is enabled.
- Every decision is checked against sensor validity, policy version, safety bounds and device state.
- Manual override is available to authorized user.
- Mode transition and override are audited.

## 6. Control architecture

```mermaid
flowchart TD
  T[Telemetry] --> V[Validate freshness and validity]
  V --> P[Policy / Rule Engine]
  A[AI prediction or recommendation] --> P
  P --> S[Safety validation]
  S -->|Allowed| C[Control Service]
  S -->|Blocked| L[Decision log + alert]
  C --> D[Device adapter]
  D --> F[Feedback / acknowledgement]
  F --> Q[Verify final state]
  Q --> H[Command history + audit]
```

AI Service must never call the device adapter or publish actuator commands directly.

## 7. Safety requirements

- No automatic action from stale/invalid sensor readings.
- Define per-device safe state and behavior on communication failure before enabling automatic mode.
- Define hard safety bounds separately from normal operating thresholds.
- Use hysteresis/deadband to prevent rapid on/off oscillation.
- Use minimum on/off duration where appropriate.
- Add command timeout and acknowledgement handling.
- Prevent conflicting commands to the same actuator.
- Provide manual override and visible automatic-mode status.
- Record the reason and policy version for every automatic decision.
- Do not copy universal poultry temperature/humidity thresholds into code. Operating thresholds must be configured from validated husbandry references and depend on flock age, house conditions and equipment.

## 8. Proposed policy structure

```json
{
  "policyId": "policy-house-a-v1",
  "houseId": "house-a",
  "enabled": false,
  "mode": "AUTOMATIC",
  "rules": [
    {
      "ruleId": "fan-on-high-temperature",
      "when": {
        "metric": "TEMPERATURE",
        "operator": "GTE",
        "thresholdRef": "configured-threshold"
      },
      "action": {
        "deviceType": "FAN",
        "command": "ON"
      },
      "hysteresis": {
        "offThresholdRef": "configured-lower-threshold"
      }
    }
  ],
  "safety": {
    "requireFreshSensor": true,
    "manualOverrideAllowed": true,
    "commandTimeoutSeconds": 10
  }
}
```

This is a schema illustration, not a validated poultry operating policy.

## 9. Simulator requirements

Simulator should support:
- Normal stable readings.
- Gradual temperature rise.
- Sudden temperature/humidity change.
- Air-quality deterioration.
- Sensor disconnect.
- Invalid/out-of-range payload.
- Delayed/out-of-order message.
- Actuator acknowledgement success/failure.
- Manual and automatic command visualization.

Every scenario must be reproducible by a named scenario ID or configuration.

## 10. Acceptance criteria

- Valid telemetry is stored and visible.
- Duplicate message is not double-counted.
- Stale/invalid reading is marked and excluded from unsafe control decision.
- Manual command changes simulated device state and is logged.
- AI-assisted command requires explicit user acceptance.
- Automatic mode executes a configured rule without per-command confirmation.
- Sensor failure blocks normal automatic action and triggers configured safe behavior/alert.
- Device timeout is visible and traceable.
- Manual override disables/overrides automatic action according to policy.