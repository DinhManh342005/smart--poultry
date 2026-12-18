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

## Authorization & Control policy (TV2 Phase 2)

- **Auth (`DEC-002`):** Stateless HS256 JWT access token (default TTL `3600s` via `JWT_ACCESS_TOKEN_TTL_SECONDS`). Clients clear local session and redirect to login on `401`.
- **House Scope (`DEC-020`):**
  - `ADMIN` and `FARM_MANAGER` have full farm/house visibility and control operations.
  - `STAFF` is strictly restricted to houses in `user_house_assignments` across farm/house, flock, care, IoT sensors/devices, alerts, media, AI jobs/analysis, control views, and reports (`403 FORBIDDEN` on unassigned houses; list endpoints filter to assigned houses).
  - Direct actuator commands (`POST /api/v1/devices/{deviceId}/commands`), control mode/policy updates, and AI recommendation accept/reject remain restricted to `ADMIN` and `FARM_MANAGER`.
- **Control Safety (`DEC-015`):** `AUTOMATIC` mode and `AUTOMATIC` device commands remain locked (`422 BUSINESS_RULE_VIOLATION` + `audit_logs` entry) until hardware safe-state policies are explicitly approved.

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
