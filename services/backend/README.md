# Smart Poultry Backend (`services/backend`)

Spring Boot modular monolith (`Java 21`, `Spring Boot 3.4.5`, `MySQL 8.4`, `Flyway`, `Maven Wrapper`).

## Local verification commands

```bash
# Format & lint (spring-javaformat)
./mvnw -q -B spring-javaformat:apply
./mvnw -q -B validate

# Full test suite (H2 MySQL mode + Flyway migrations)
./mvnw -B clean test

# Package JAR
./mvnw -q -B -DskipTests package
```

## Health & Readiness endpoints

- `GET /api/v1/health` — liveness probe (`200 OK`, public).
- `GET /api/v1/health/ready` — readiness probe verifying database connectivity via `SELECT 1` (`200 OK` with `checks.database = UP`, or `503 SERVICE_UNAVAILABLE` without leaking internal details when DB is unreachable).

## Authorization, AUTOMATIC Control & Simulation Clock (Phase 2 & 3)

- **Auth (`DEC-002`):** Stateless HS256 JWT access token (default TTL `3600s` via `JWT_ACCESS_TOKEN_TTL_SECONDS`). Clients clear local session and redirect to login on `401`.
- **House Scope (`DEC-020`):**
  - `ADMIN` and `FARM_MANAGER` have full farm/house visibility and control operations.
  - `STAFF` is strictly restricted to houses in `user_house_assignments` across farm/house, flock, care, IoT sensors/devices, alerts, media, AI jobs/analysis, control views, and reports (`403 FORBIDDEN` on unassigned houses; list endpoints filter to assigned houses).
  - Direct actuator commands (`POST /api/v1/devices/{deviceId}/commands`), control mode/policy updates, AI recommendation accept/reject, and simulation clock updates remain restricted to `ADMIN` and `FARM_MANAGER`.
- **Safe `AUTOMATIC` Control (`DEC-015` / `P3-TV2-01`):**
  - Switching a house to `AUTOMATIC` requires an active `control_policy` with valid `safetyBounds` (otherwise `422 BUSINESS_RULE_VIOLATION` + `CONTROL_MODE_CHANGE_BLOCKED` audit).
  - Incoming telemetry is evaluated against house-configured `house_thresholds` (zero hardcoded universal poultry thresholds) with strict safety gates: `GOOD` sensor quality only (blocks on `BAD`/`STALE`), hard `minFanSpeed`/`maxFanSpeed` clamping, hysteresis recovery, anti-oscillation cooldown, manual override cooldown, device `ONLINE`/freshness checks, and full `control_decisions` + `CONTROL_FAILURE` alert + `audit_logs` traceability.
  - Direct client-submitted `POST /api/v1/devices/{deviceId}/commands` with `sourceMode=AUTOMATIC` remains blocked (`422`) so automatic commands can only originate from the Backend safety rule engine.
- **Global `Simulation Clock` (`DEC-011` / `P3-TV2-02`):**
  - `GET /api/v1/simulation/clock` (readable by clients and IoT simulator) and `PUT /api/v1/simulation/clock` (`ADMIN`/`FARM_MANAGER`).
  - Supports `REALTIME` and `SIMULATED` modes (`simulatedAt`, `simulationDate`, `advanceDays`, `advanceMinutes`, `speedMultiplier`) to fast-forward flock age/stage and simulator timestamps while automatically labeling all generated records `SIMULATED`.

## Media cleanup & Retention configuration (`DEC-019`)

All windows are externalized in `src/main/resources/application.yml` and overridable via environment variables:

| Property | Env variable | Default | Purpose |
|---|---|---|---|
| `app.media.cleanup.enabled` | `MEDIA_CLEANUP_ENABLED` | `true` | Enable scheduled cleanup of abandoned `PENDING` uploads |
| `app.media.cleanup.pending-expiry-minutes` | `MEDIA_PENDING_EXPIRY_MINUTES` | `60` | Mark `PENDING` media older than N minutes as `FAILED` |
| `app.media.cleanup.fixed-delay-ms` | `MEDIA_CLEANUP_FIXED_DELAY_MS` | `300000` | Cleanup scheduler delay (5 minutes) |
| `app.media.cleanup.delete-orphan-objects` | `MEDIA_CLEANUP_DELETE_ORPHAN_OBJECTS` | `true` | Best-effort deletion of orphan local/S3 objects when marking `FAILED` |
| `app.retention.telemetry-days` | `RETENTION_TELEMETRY_DAYS` | `90` | Telemetry retention window (days) |
| `app.retention.media-days` | `RETENTION_MEDIA_DAYS` | `30` | Media retention window (days, aligned with ADR-004 B2 lifecycle) |
| `app.retention.ai-artifact-days` | `RETENTION_AI_ARTIFACT_DAYS` | `30` | AI artifact retention window (days) |
