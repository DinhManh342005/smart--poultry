# ADR-018: Alert Severity Levels

**Status:** Accepted
**Date:** 2026-12-05
**Deciders:** Tech Lead (TV2), AI Lead (TV1), IoT Lead (TV3)

## Context

Alert system needs standardized severity levels for consistent UX, escalation, and filtering. BACKEND_SPEC §4.7 and API_CONTRACT propose INFO/WARNING/CRITICAL.

## Decision

**Three severity levels: INFO, WARNING, CRITICAL**

| Level | Display (VI) | Display (EN) | Use Case | Escalation |
|-------|--------------|--------------|----------|------------|
| **INFO** | Thông tin | Info | Device online/offline, routine events, forecast available | None — log only |
| **WARNING** | Cảnh báo | Warning | Threshold attention zone, anomaly detected (medium), forecast rising trend, data quality uncertain | Notify assigned staff within 15 min |
| **CRITICAL** | Nguy hiểm | Critical | Threshold critical zone, anomaly high, device offline >5min, control command failed, piling detected | Notify farm manager immediately, auto-escalate after 5 min |

## Consequences

### Positive
- **Clear triage** — Three levels = obvious priority
- **Vietnamese labels** — Matches target user language
- **Escalation policy** — Defined per level
- **Filterable** — UI can show only WARNING+CRITICAL

### Negative
- **Only 3 levels** — Some nuance lost (e.g., "urgent but not critical")
- **Fixed mapping** — Threshold-to-severity hardcoded in policy

## Implementation

```sql
-- Migration V1
CREATE TYPE alert_severity AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- house_thresholds table stores numeric bounds
-- Backend maps: value > critical_max → CRITICAL, > attention_max → WARNING
```

```java
// Backend enum
public enum AlertSeverity {
    INFO, WARNING, CRITICAL
}
```

```python
# AI Service schema
class AnomalyFlag(BaseModel):
    severity: Literal["LOW", "MEDIUM", "HIGH"]  # Maps to INFO/WARNING/CRITICAL
```

## Mapping: AI Anomaly → Alert Severity

| AI Anomaly Severity | Alert Severity | Condition |
|---------------------|----------------|-----------|
| LOW | INFO | Anomaly score 0.3–0.5, no threshold breach |
| MEDIUM | WARNING | Anomaly score 0.5–0.7, or attention threshold |
| HIGH | CRITICAL | Anomaly score >0.7, or critical threshold, or rate-of-change |

## Alternatives Considered

| Levels | Verdict |
|--------|---------|
| 4 levels (LOW, MEDIUM, HIGH, CRITICAL) | Rejected — LOW/INFO overlap, adds complexity |
| 5 levels | Rejected — Over-engineering for MVP |
| Numeric (1-10) | Rejected — Not actionable for UI |

## References

- BACKEND_SPECIFICATION.md §4.7 (Alert)
- API_CONTRACT.md → Alert endpoints
- BR-CTRL-002 (Automatic mode safety)