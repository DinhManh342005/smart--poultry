# ADR-001: Primary Key ID Strategy

**Status:** Accepted
**Date:** 2026-12-05
**Deciders:** Tech Lead (TV2), AI Lead (TV1), IoT Lead (TV3)

## Context

Need to decide on primary key type for all database entities across Backend (PostgreSQL/MySQL), AI Service (metadata), and IoT device registry.

Options considered:
1. **Auto-increment BIGINT** — Simple, small, fast joins
2. **UUID (v4/v7)** — Globally unique, no coordination, distributed-friendly
3. **ULID** — Sortable, compact, URL-safe
4. **String (custom)** — Flexible but inconsistent

## Decision

**Use UUID v7 (time-ordered) for all primary keys.**

- PostgreSQL: `gen_random_uuid()` (v4) or `uuid_generate_v7()` if extension available
- MySQL: `UUID()` (v1) or application-generated UUID v7
- Application layer generates UUID v7 for better index locality

## Consequences

### Positive
- **Globally unique** — No collisions across services, databases, environments
- **Distributed-friendly** — AI Service, Backend, IoT can generate IDs independently
- **No coordination** — No sequence/auto-increment bottleneck
- **Security** — Non-guessable (vs sequential integers)
- **Merge-safe** — Easy to merge data from dev/staging/prod

### Negative
- **Storage** — 16 bytes vs 8 bytes (BIGINT)
- **Index size** — Larger B-tree, slightly slower joins
- **Debugging** — Harder to read in logs vs `12345`
- **MySQL** — `UUID()` is v1 (MAC + time), not v7; need app-side generation

## Implementation

```java
// Java (Backend)
@Id
@GeneratedValue(generator = "uuid7")
@GenericGenerator(name = "uuid7", strategy = "io.hypersistence.utils.hibernate.id.UuidGenerator")
@Column(columnDefinition = "BINARY(16)")
private UUID id;

// Python (AI Service)
import uuid
# UUID v7 implementation (time-ordered)
def uuid7() -> UUID: ...

# SQL (Migration)
id UUID PRIMARY KEY DEFAULT gen_random_uuid()
```

## Alternatives Considered

| Option | Verdict |
|--------|---------|
| BIGINT | Rejected — requires coordination, not merge-safe |
| ULID | Rejected — less standard, limited DB support |
| String (nanoid) | Rejected — inconsistent, no native DB type |

## References

- [UUID v7 RFC 9562](https://www.rfc-editor.org/rfc/rfc9562)
- [Hibernate UUID generators](https://hibernate.org/orm/documentation/6.2/)
- DEC-003 (Migration tool) — uses UUID in all tables