# ADR-003: Database Migration Tool

**Status:** Accepted
**Date:** 2026-12-05
**Deciders:** Tech Lead (TV2)

## Context

Need a database migration tool for Spring Boot Backend. Schema evolution must be versioned, reviewable, and executable on clean and existing databases.

Options:
1. **Flyway** — Industry standard, SQL-based, Spring Boot integration
2. **Liquibase** — XML/YAML/JSON/SQL, more features, complex
3. **Hibernate `ddl-auto: update`** — Dev only, unsafe for production

## Decision

**Use Flyway (Community Edition) with SQL migrations.**

- Maven plugin: `org.flywaydb:flyway-maven-plugin`
- Migrations in `src/main/resources/db/migration/`
- Naming: `V<version>__<description>.sql` (e.g., `V2__add_flock_status_index.sql`)
- Baseline: `V1__init_schema.sql` (this decision)

## Consequences

### Positive
- **Pure SQL** — Full DDL/DML control, no abstraction leaks
- **Versioned** — Each migration is immutable, traceable
- **Spring Boot native** — Auto-runs on startup, config via `application.yml`
- **Rollback via compensating migrations** — No down migrations, only forward
- **Team-friendly** — SQL is universal, reviewable in PR

### Negative
- **No automatic rollback** — Must write compensating migration
- **Manual effort** — Developers write SQL (not auto-generated)
- **MySQL limitations** — Some DDL not transactional (implicit commit)

## Configuration

```yaml
# application.yml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
    validate-on-migrate: true
    out-of-order: false
```

```xml
<!-- pom.xml -->
<plugin>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-maven-plugin</artifactId>
    <version>10.15.0</version>
    <configuration>
        <url>${flyway.url}</url>
        <user>${flyway.user}</user>
        <password>${flyway.password}</password>
    </configuration>
</plugin>
```

## Migration Rules

1. **Immutable** — Once merged, never modify. Fix with new migration.
2. **Single responsibility** — One logical change per file.
3. **Idempotent where possible** — `CREATE INDEX IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
4. **Test on clean DB** — `mvn flyway:clean flyway:migrate` must pass.
5. **Test on existing data** — Run against staging snapshot.

## Alternatives Considered

| Tool | Verdict |
|------|---------|
| Liquibase | Rejected — XML overhead, steeper learning curve, overkill for SQL-first team |
| Hibernate `update` | Rejected — Unsafe, no review trail, production disaster risk |

## References

- [Flyway Documentation](https://flywaydb.org/documentation/)
- [Spring Boot Flyway Integration](https://docs.spring.io/spring-boot/docs/current/reference/html/howto.html#howto.data-initialization.migration-tool)
- V1__init_schema.sql (baseline)

## Addendum (2026-12-09): MySQL 8.4 Dialect & H2 Test Alignment

- System-of-record dialect is **MySQL 8.4** (`CHAR(36)` for UUID v7 PKs, `DATETIME(3)`, `JSON`, `ENGINE=InnoDB`), matching `infra/compose.yaml` and `application.yml`.
- Baseline migration `V1__init_schema.sql` (29 tables) and subsequent migrations (`V2__media_storage_lifecycle.sql`, ...) MUST use MySQL 8.4 syntax compatible with H2 `MODE=MySQL` so `@SpringBootTest` runs the exact same Flyway migrations in CI without Docker.
- Hibernate `ddl-auto` stays `none` in all environments; Flyway is the sole owner of schema changes.