# ADR-004: Database Dialect and Schema Ownership (MySQL 8.4 + Flyway)

**Status:** Accepted
**Date:** 2026-12-09
**Deciders:** Tech Lead (TV2)
**Related:** ADR-001 (UUID primary keys), ADR-003 (Flyway), DEC-003, DEC-001

## Context

The repository already fixes MySQL as the system of record:

- `infra/compose.yaml` runs `mysql:8.4` and the backend container receives
  `SPRING_DATASOURCE_URL=jdbc:mysql://mysql:3306/smart_poultry`.
- `services/backend/src/main/resources/application.yml` default datasource is
  `jdbc:mysql://localhost:3306/smart_poultry` with `org.hibernate.dialect.MySQLDialect`.
- `docs/architecture/DATA_ARCHITECTURE.md` states "MySQL is the system-of-record for business data".

However, the baseline migration `src/main/resources/db/migration/V1__init_schema.sql`
was written for PostgreSQL (`CREATE EXTENSION`, `gen_random_uuid()`, `TIMESTAMPTZ`,
`JSONB`, `TEXT[]`, `INET`, `ON CONFLICT`, PL/pgSQL trigger loop) and could not run on
MySQL 8.4. Flyway was documented (ADR-003) but no `flyway-core` dependency existed, so
migrations were never executed anywhere.

Two options were on the table:

1. **Switch the project to PostgreSQL** — keep the migration, change compose, the
   datasource, and the docs.
2. **Keep MySQL and rewrite the baseline for MySQL 8.4** — align the migration with the
   infrastructure that the whole team already provisions.

## Decision

**MySQL 8.4 is the single canonical dialect. Flyway is the only schema owner.**

1. `V1__init_schema.sql` is MySQL 8.4 DDL (baseline, never executed before this change,
   so rewriting it does not violate migration immutability).
2. `flyway-core` + `flyway-mysql` (Flyway 10.20.1, managed by Spring Boot 3.4.5) are
   dependencies of the backend; `spring.flyway` is enabled for the MySQL profiles.
3. H2 (in-memory, `MODE=MySQL`) remains the local/dev/test database and is created from
   `src/main/resources/schema.sql` via `spring.sql.init`; Flyway is disabled in the `dev`
   profile and in tests (`src/test/resources/application.yml`).
4. `hibernate.jdbc.time_zone: UTC` + `DATETIME(6)` columns: business timestamps are
   stored as UTC wall-clock values, matching the DATA_ARCHITECTURE rule.

### MySQL type mapping

| PostgreSQL draft | MySQL 8.4 |
|---|---|
| `CREATE EXTENSION uuid-ossp / pgcrypto` | removed |
| `UUID DEFAULT gen_random_uuid()` | `VARCHAR(36)`, UUID generated in the application (ADR-001) |
| `TIMESTAMPTZ` | `DATETIME(6)`, UTC |
| `JSONB` | `JSON` |
| `TEXT[]` (`applicable_stages`, `tags`) | `JSON` array |
| `INET` | `VARCHAR(45)` |
| `ON CONFLICT ... DO NOTHING` | `INSERT IGNORE` |
| PL/pgSQL `updated_at` trigger loop | removed — entities maintain `updated_at` (`@PreUpdate`), `DEFAULT CURRENT_TIMESTAMP` covers raw SQL inserts |
| `VALUES (...) AS t(...)` derived table | `SELECT ... UNION ALL` derived table |

### Schema reconciled with the running entities

The PostgreSQL draft did not match the JPA entities that the iot module already uses
(and that H2 `schema.sql` already implements), which would have made the MySQL profile
fail at runtime even after the dialect fix. The baseline therefore follows the entities:

- `houses.code` → `houses.house_code` (`uk_houses_code`); `houses.farm_id` is nullable
  until the Farm module gets an entity.
- `devices.device_token VARCHAR(255)` added (X-Device-Token device authentication).
- `house_devices` uses a surrogate `id` PK with `UNIQUE (house_id, device_id)` and
  `created_at`, matching `HouseDevice`.
- `sensor_readings` has `UNIQUE (device_id, message_id, metric)` so telemetry
  idempotency is enforced by the database as well as by the service.

## Consequences

### Positive

- One dialect end to end; `make infra-up` and the backend container agree on MySQL 8.4.
- Schema is versioned and reproducible (`V1` baseline) instead of being implicit in H2.
- Dev/test stay fast and Docker-free (H2 in MySQL mode) while production uses real MySQL.
- JSON columns replace JSONB without changing the JSON payloads stored by the API.

### Negative / accepted risks

- The MySQL migration is **not** executed by `make backend-test` (tests use H2), so a
  syntax regression can slip through until a MySQL instance is available.
- H2 in MySQL mode is only an approximation: `JSON` behaviour (no indexing, no
  operators), `DATETIME(6)` precision and `INSERT IGNORE` semantics differ slightly.
- MySQL has no native UUID v7 and no `gen_random_uuid()`; IDs are application-generated
  (`UUID.randomUUID()` today, UUID v7 later) stored as `VARCHAR(36)`. `BINARY(16)` from
  ADR-001 is not used because the entities already map `UUID` with
  `@JdbcTypeCode(SqlTypes.VARCHAR)`; switching to `BINARY(16)` would be a separate,
  coordinated change.
- MySQL DDL is not transactional; a failed migration can leave a partial schema, so
  `flyway:clean` on throw-away databases and forward-fix migrations are the recovery path.
- Migrations must be MySQL-only from now on: no `CREATE EXTENSION`, no `TIMESTAMPTZ`,
  no `JSONB`, no PL/pgSQL.

## Implementation

```yaml
# application.yml (default / Docker profile)
spring:
  jpa:
    properties:
      hibernate:
        dialect: org.hibernate.dialect.MySQLDialect
        jdbc:
          time_zone: UTC
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
    baseline-version: 0
    validate-on-migrate: true
    out-of-order: false
    clean-disabled: true
---
spring:
  config:
    activate:
      on-profile: dev
  flyway:
    enabled: false
```

```xml
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-core</artifactId>
</dependency>
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-mysql</artifactId>
  <scope>runtime</scope>
</dependency>
```

## Verification performed

- `mvn -B test` — 8/8 tests pass on H2 (Flyway disabled for tests).
- `V1__init_schema.sql` executed end to end with H2 2.3.232 in `MODE=MySQL`
  (`org.h2.tools.RunScript`): 29 tables, 52 foreign keys, 3 seeded roles.
- **Not verified against a real MySQL 8.4 instance** — Docker is not installed on the
  developer machine used for this change.

## Follow-ups

1. Run `make infra-up` on a machine with Docker and confirm
   `mvn flyway:migrate`/backend startup applies `V1` to MySQL 8.4 (then record the result
   in this ADR).
2. `docs/contracts/backend/FARM_OPERATIONS_SCHEMA.md` still shows PostgreSQL-flavored
   DDL snippets (`TIMESTAMPTZ`, `NOW()`); convert when that contract is next touched.
3. Consider `BINARY(16)` UUID storage (ADR-001) once all entities and the driver mapping
   can change together.
4. Add a Testcontainers MySQL integration test once Docker is available in CI.

## References

- [MySQL 8.4 Reference Manual — Data Types](https://dev.mysql.com/doc/refman/8.4/en/data-types.html)
- [Spring Boot — Execute Flyway Database Migrations on Startup](https://docs.spring.io/spring-boot/how-to/data-initialization.html)
- [Flyway 10 — MySQL support module](https://documentation.red-gate.com/flyway)
- ADR-001 (UUID strategy), ADR-003 (Flyway), `docs/architecture/DATA_ARCHITECTURE.md`
