# Telemetry Contract — IoT Device → Backend

**Version:** 1.0
**Status:** Approved
**Base Path:** `/api/v1/iot/telemetry`
**Protocol:** HTTP/1.1 (MQTT TBD)
**Authentication:** Device token (Header: `X-Device-Token`) — mechanism TBD (DEC-019)

---

## 1. Endpoint

```
POST /api/v1/iot/telemetry
Content-Type: application/json
X-Device-Token: <device-token>
```

---

## 2. Request Schema

```json
{
  "deviceId": "string (UUID)",
  "houseId": "string (UUID)",
  "zoneId": "string (optional)",
  "messageId": "string (UUID, required for deduplication)",
  "measuredAt": "ISO-8601 UTC timestamp (e.g., 2026-12-01T10:15:00Z)",
  "receivedAt": "ISO-8601 UTC timestamp (optional, set by device if clock synced)",
  "sourceType": "SIMULATED | REAL_OBSERVATION",
  "readings": [
    {
      "metric": "TEMPERATURE | HUMIDITY | AIR_QUALITY | CO2 | NH3 | LIGHT_INTENSITY",
      "value": "number",
      "unit": "CEL | PERCENT | PPM | INDEX | LUX",
      "quality": "GOOD | UNCERTAIN | BAD (optional, default GOOD)"
    }
  ]
}
```

### Field Requirements

| Field | Required | Type | Description |
|-------|----------|------|-------------|
| `deviceId` | ✅ | UUID | Registered device identifier |
| `houseId` | ✅ | UUID | House where device is installed |
| `zoneId` | ❌ | string | Zone within house (e.g., "left", "center", "right") |
| `messageId` | ✅ | UUID | **Unique per payload** — used for deduplication |
| `measuredAt` | ✅ | ISO-8601 | When reading was taken (device clock) |
| `receivedAt` | ❌ | ISO-8601 | When payload sent (if device has NTP) |
| `sourceType` | ✅ | enum | `SIMULATED` or `REAL_OBSERVATION` |
| `readings` | ✅ | array | Min 1, max 20 readings per payload |
| `readings[].metric` | ✅ | enum | See metric table below |
| `readings[].value` | ✅ | number | Sensor value |
| `readings[].unit` | ✅ | string | Must match metric (see table) |
| `readings[].quality` | ❌ | enum | Default `GOOD` |

### Metric & Unit Mapping

| Metric | Unit | Typical Range | Description |
|--------|------|---------------|-------------|
| `TEMPERATURE` | `CEL` | -10 ~ 50 | Ambient temperature |
| `HUMIDITY` | `PERCENT` | 0 ~ 100 | Relative humidity |
| `AIR_QUALITY` | `INDEX` | 0 ~ 500 | Composite AQI |
| `CO2` | `PPM` | 0 ~ 10000 | Carbon dioxide |
| `NH3` | `PPM` | 0 ~ 100 | Ammonia |
| `LIGHT_INTENSITY` | `LUX` | 0 ~ 100000 | Light level |

---

## 3. Response

### Success (200)
```json
{
  "success": true,
  "data": {
    "accepted": true,
    "messageId": "same-as-request",
    "storedCount": 3
  },
  "meta": { "requestId": "req-abc123", "timestamp": "2026-12-01T10:15:00Z" },
  "error": null
}
```

### Duplicate MessageId (200 — idempotent)
```json
{
  "success": true,
  "data": {
    "accepted": false,
    "messageId": "same-as-request",
    "storedCount": 0,
    "reason": "DUPLICATE_MESSAGE_ID"
  },
  "meta": { "requestId": "req-abc123", "timestamp": "2026-12-01T10:15:00Z" },
  "error": null
}
```

### Validation Error (400)
```json
{
  "success": false,
  "data": null,
  "meta": { "requestId": "req-abc123", "timestamp": "2026-12-01T10:15:00Z" },
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "field": "readings[0].unit", "issue": "Invalid unit for metric TEMPERATURE, expected CEL" },
      { "field": "messageId", "issue": "Missing required field" }
    ]
  }
}
```

### Device Not Registered (401)
```json
{
  "success": false,
  "data": null,
  "meta": { "requestId": "req-abc123", "timestamp": "2026-12-01T10:15:00Z" },
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Device not registered or invalid token",
    "details": []
  }
}
```

### Device Not Assigned to House (403)
```json
{
  "success": false,
  "data": null,
  "meta": { "requestId": "req-abc123", "timestamp": "2026-12-01T10:15:00Z" },
  "error": {
    "code": "FORBIDDEN",
    "message": "Device not assigned to specified house",
    "details": []
  }
}
```

---

## 4. Device Registration Flow (Prerequisite)

Before sending telemetry, device must be registered in Backend:

```bash
# Admin registers device
POST /api/v1/devices
{
  "houseId": "house-uuid",
  "deviceCode": "ESP32-HOUSE1-TEMP-01",
  "deviceType": "SENSOR_TEMP_HUM",
  "protocol": "HTTP",
  "configuration": { "intervalSec": 60 }
}

# Response includes deviceId and deviceToken
{
  "deviceId": "uuid",
  "deviceToken": "base64-encoded-token"
}
```

Device stores `deviceToken` and includes in `X-Device-Token` header.

---

## 5. Example Payloads

### Normal Multi-Sensor Reading
```json
{
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "houseId": "f1e2d3c4-b5a6-7890-abcd-ef1234567890",
  "zoneId": "center",
  "messageId": "11111111-2222-3333-4444-555555555555",
  "measuredAt": "2026-12-01T10:15:00Z",
  "sourceType": "SIMULATED",
  "readings": [
    { "metric": "TEMPERATURE", "value": 28.5, "unit": "CEL", "quality": "GOOD" },
    { "metric": "HUMIDITY", "value": 65.2, "unit": "PERCENT", "quality": "GOOD" },
    { "metric": "CO2", "value": 1200, "unit": "PPM", "quality": "GOOD" }
  ]
}
```

### Single Reading (Heartbeat)
```json
{
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "houseId": "f1e2d3c4-b5a6-7890-abcd-ef1234567890",
  "messageId": "22222222-3333-4444-5555-666666666666",
  "measuredAt": "2026-12-01T10:16:00Z",
  "sourceType": "SIMULATED",
  "readings": [
    { "metric": "TEMPERATURE", "value": 28.7, "unit": "CEL" }
  ]
}
```

### Uncertain Quality
```json
{
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "houseId": "f1e2d3c4-b5a6-7890-abcd-ef1234567890",
  "messageId": "33333333-4444-5555-6666-777777777777",
  "measuredAt": "2026-12-01T10:17:00Z",
  "sourceType": "REAL_OBSERVATION",
  "readings": [
    { "metric": "NH3", "value": 18.5, "unit": "PPM", "quality": "UNCERTAIN" }
  ]
}
```

---

## 6. Invalid Payload Examples

### Wrong Unit
```json
{ "metric": "TEMPERATURE", "value": 28.5, "unit": "PERCENT" }
→ 400 VALIDATION_ERROR: "Invalid unit for metric TEMPERATURE, expected CEL"
```

### Missing messageId
```json
{ "deviceId": "...", "houseId": "...", "measuredAt": "...", "sourceType": "SIMULATED", "readings": [...] }
→ 400 VALIDATION_ERROR: "Missing required field: messageId"
```

### Out of Range
```json
{ "metric": "HUMIDITY", "value": 150, "unit": "PERCENT" }
→ 400 VALIDATION_ERROR: "Value 150 out of range for HUMIDITY (0-100)"
```

### Empty Readings
```json
{ "readings": [] }
→ 400 VALIDATION_ERROR: "At least one reading required"
```

---

## 7. Retry & Backoff Guidance (IoT Device Side)

| Scenario | Action |
|----------|--------|
| **200 OK (accepted=true)** | Success — continue normal interval |
| **200 OK (accepted=false, DUPLICATE)** | Success (already stored) — continue normal interval |
| **400 Validation Error** | **Do not retry** — fix payload format |
| **401 Unauthorized** | Re-register device / refresh token |
| **403 Forbidden** | Check device-house assignment in Backend |
| **429 Too Many Requests** | Backoff: 60s → 120s → 300s (max 5 min) |
| **5xx / Timeout / Network Error** | Retry with exponential backoff: 5s, 10s, 30s, 60s, 120s (max 5 min). Max 5 retries. |
| **Clock Drift Detected** | Sync via NTP before next send |

### Pseudocode
```python
async def send_telemetry(payload, max_retries=5):
    base_delay = 5  # seconds
    for attempt in range(max_retries):
        try:
            resp = await http.post("/api/v1/iot/telemetry", json=payload, headers={"X-Device-Token": token})
            if resp.status == 200:
                return resp.json()
            elif resp.status == 400:
                log.error("Validation error - fix payload")
                return None
            elif resp.status in (401, 403):
                await re_register_device()
                continue
        except (TimeoutError, ConnectionError):
            pass

        delay = min(base_delay * (2 ** attempt), 300)
        await asyncio.sleep(delay + random.uniform(0, 1))

    log.error("Max retries exceeded")
    return None
```

---

## 8. Backend Processing Rules

1. **Deduplication**: `messageId` unique per device. Duplicate → `accepted=false`, no storage.
2. **Timestamp Validation**: `measuredAt` must be within ±24h of server time. Outside → 400.
3. **Value Validation**: Each reading validated against metric range (see table).
4. **Unit Enforcement**: Unit must match metric exactly.
5. **Device-House Binding**: Device must be assigned to `houseId` in `house_devices`.
6. **Zone Validation**: If `zoneId` provided, must match device's zone in `house_devices`.
7. **Freshness**: Backend computes `receivedAt` = NOW() if not provided. Staleness = `receivedAt - measuredAt`.
8. **Storage**: Each reading → `sensor_readings` row. Batch insert in single transaction.
9. **Threshold Evaluation**: After storage, evaluate against `house_thresholds` → create alerts if needed.
10. **Latest State Update**: Update device `last_seen_at` and house latest sensor cache.

---

## 9. Testing with curl

```bash
# Valid payload
curl -X POST http://localhost:8080/api/v1/iot/telemetry \
  -H "Content-Type: application/json" \
  -H "X-Device-Token: <token>" \
  -d '{
    "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "houseId": "f1e2d3c4-b5a6-7890-abcd-ef1234567890",
    "messageId": "11111111-2222-3333-4444-555555555555",
    "measuredAt": "2026-12-01T10:15:00Z",
    "sourceType": "SIMULATED",
    "readings": [
      { "metric": "TEMPERATURE", "value": 28.5, "unit": "CEL" },
      { "metric": "HUMIDITY", "value": 65.2, "unit": "PERCENT" }
    ]
  }'

# Duplicate (should return accepted=false)
curl -X POST ... -d '{"deviceId": "...", "houseId": "...", "messageId": "11111111-2222-3333-4444-555555555555", ...}'
```

---

## 10. Related Contracts

- **Command/ACK**: `docs/contracts/iot/COMMAND_CONTRACT.md` (TBD)
- **Device Registration**: `docs/contracts/api/API_CONTRACT.md` → `/devices` endpoints
- **Alert Creation**: Triggered by threshold evaluation on stored readings

---

## 11. Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-12-05 | Initial approved version |