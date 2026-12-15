# ADR-005: Authentication — JWT for users, `X-Device-Token` for devices

**Status:** Proposed (owner sign-off pending)
**Date:** 2026-12-09
**Deciders:** Tech Lead (TV2 — backend)
**Related:** DEC-002 (token lifecycle), DEC-007 (device authentication), DEC-020 (user scope, still open), ADR-001 (UUID ids), ADR-003/ADR-004 (Flyway/MySQL)

## Context

`docs/contracts/api/API_CONTRACT.md` already listed `POST /auth/login` and
`POST /auth/logout`, but the backend had **no authentication at all**:

- no `spring-boot-starter-security` / JWT dependency in `pom.xml`;
- `POST /api/v1/iot/telemetry` accepted any device id and any `deviceId`/`houseId` pair,
  so a simulator (or a stranger) could write telemetry for an arbitrary device;
- `GET/POST /api/v1/devices` was fully public;
- V1 had `users` / `roles` / `user_roles` tables but nothing read them;
- DEC-002 (token lifecycle) and DEC-007 (device auth) were still OPEN.

The demo needs two clearly separated identities:

1. **Humans** (dashboard/frontend) — log in once, call user endpoints with a bearer token.
2. **Devices** (ESP32 firmware / Wokwi simulator) — no human login, must prove "I am this
   device" on every telemetry request.

## Decision

### 1. Users: HS256 JWT access + refresh tokens

- Stack: `spring-boot-starter-security` + `spring-boot-starter-oauth2-resource-server`
  (Nimbus JOSE, `NimbusJwtEncoder` / `NimbusJwtDecoder`, HS256 shared secret).
- Access token: TTL **15 minutes**, claims `sub` (user id), `username`, `roles`
  (role codes, mapped to `ROLE_*` authorities), `typ=access`, `jti`, `iss`.
- Refresh token: TTL **7 days**, `sub` + `typ=refresh` only. It is **not** accepted as a
  bearer access token (a `typ` validator rejects it on the resource-server decoder).
- Logout revokes both tokens: their `jti` values are written to the new
  `revoked_tokens` table (Flyway `V2__add_revoked_tokens.sql`), and both decoders reject
  revoked `jti` immediately — no token blocklist TTL window.
- Login failure policy: unknown user / wrong password → `UNAUTHENTICATED` (same message,
  no user enumeration); 5 consecutive failures lock the account for 15 minutes
  (`locked_until`, `failed_login_count` on `users`).
- The seeded admin (`app.seed.admin.*`, `CommandLineRunner`) exists so the demo has an
  account without manual SQL.

### 2. Devices: pre-shared `X-Device-Token` header

- Every device row has `devices.device_token` (VARCHAR 255). A device is registered by an
  authenticated `ADMIN` / `FARM_MANAGER` via `POST /api/v1/devices`; the response returns
  the token **once** (the UI/firmware must store it).
- Telemetry requests must send `X-Device-Token`. The backend loads the device from
  `deviceId`, compares the header with the stored token using
  `MessageDigest.isEqual` (constant-time), and rejects missing / unknown device /
  mismatched token with `401 UNAUTHENTICATED` — the same code and message for every
  failure, so the endpoint does not reveal which check failed.
- The token is not a JWT: it is an opaque per-device credential. This keeps firmware
  tiny (one string constant) and lets a device be revoked by rotating one column.
- `/api/v1/iot/telemetry` stays `permitAll` at the HTTP-security layer; the token check is
  the authorization decision inside `TelemetryService.ingest`, because devices do not
  have user accounts.

### 3. Endpoint policy

| Endpoint | Policy |
|---|---|
| `POST /api/v1/auth/login` | public |
| `POST /api/v1/auth/logout` | authenticated (Bearer access token) + valid refresh token |
| `POST /api/v1/iot/telemetry` | public route, `X-Device-Token` enforced in service |
| `GET /api/v1/health`, `/error` | public |
| `GET /api/v1/devices` | authenticated |
| `POST /api/v1/devices` | `ADMIN` or `FARM_MANAGER` |

401/403 are rendered by custom entry point / access-denied handler with the standard
`ApiResponse` envelope (`UNAUTHENTICATED` / `FORBIDDEN`), so the frontend can rely on the
contract error shape.

### 4. Secrets

- `JWT_SECRET` is read from the environment (`app.security.jwt.secret`), minimum 32 bytes
  (HS256); startup fails fast if missing or too short — no default production secret.
- The `dev` profile only carries public demo values (secret, demo admin) so a fresh clone
  can run `mvn spring-boot:run -Dspring-boot.run.profiles=dev` without `.env`.
- Tokens and device tokens are never logged. The seeder logs the demo device token at
  INFO so the firmware config can copy it; that is dev-only demo data.

## Alternatives considered

- **Server-side sessions / cookies** — rejected: REST + separate frontend origin, and the
  refresh/logout semantics are explicit in the contract.
- **Opaque access tokens looked up in DB on every request** — rejected: extra query per
  request and a second token store; JWT + `jti` revocation table is simpler and still
  immediate.
- **Full OAuth2/OIDC provider (Keycloak)** — rejected as overkill for a course demo and
  it would add a container the team does not need.
- **Hashing device tokens at rest** — deferred: the current demo compares plaintext
  pre-shared tokens; hashing (SHA-256 + rotation endpoint) is recorded as a follow-up
  before any real deployment.
- **Reusing the user JWT for devices** — rejected: firmware would need a user identity
  and refresh flow; a device credential must be revocable independently.

## Consequences

- The frontend must store `accessToken` + `refreshToken` and send
  `Authorization: Bearer <accessToken>`; there is **no `/auth/refresh` endpoint yet**
  (access tokens simply expire after 15 minutes and the user logs in again). A refresh
  endpoint is a follow-up decision under DEC-002.
- `POST /api/v1/devices` now requires a role; the old "anonymous register" flow is gone.
- The demo seeder derives stable house/device ids and tokens (UUID v3 from names), so
  Wokwi/ESP32 configs do not have to be re-copied on every boot.
- New table `revoked_tokens` grows with logouts; a periodic cleanup of expired rows is a
  follow-up (index on `expires_at` is in place).
- DEC-002 and DEC-007 can move to PROPOSED/APPROVED with this ADR; DEC-020 (role scope)
  is still open — roles are global, not yet per-farm.

## Verification performed

- `mvn -B test` → 19 tests pass (`AuthIntegrationTests` 8, `TelemetryIngestionIntegrationTests`
  10, `PoultryApplicationTests` 1).
- `mvn -B validate` (spring-javaformat) passes.
- Dev profile boot: login, logout, authorized `GET /devices`, telemetry with/without
  `X-Device-Token` exercised against H2 `MODE=MySQL`.
- **Not verified on a real MySQL 8.4 instance** — the machine has no Docker/MySQL. The
  new `V2` migration is MySQL DDL and must be validated together with V1 on a real MySQL
  (see ADR-004 follow-ups).

## Follow-ups

1. Add `POST /auth/refresh` (rotate refresh token, re-check `revoked_tokens`).
2. Hash device tokens at rest + a rotation/revocation endpoint.
3. Gate `DemoDataSeeder` behind the `dev` profile (today it also runs in the default
   profile).
4. Scheduled cleanup of expired `revoked_tokens` rows.
5. Verify V1 + V2 on MySQL 8.4 (`make infra-up`) when Docker is available.
