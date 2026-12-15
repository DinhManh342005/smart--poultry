# DOC-11 — Open Decisions & Decision Log

## 1. How to use

Record unresolved decisions here. Do not silently treat proposals as approved. For each decision, state options, recommendation, impact and owner.

## 2. Open decisions

| ID | Decision | Current proposal | Why it matters | Status |
|---|---|---|---|---|
| DEC-001 | Primary key strategy | UUID/ULID or numeric ID; choose once | DB/API consistency | OPEN |
| DEC-002 | Authentication token lifecycle | HS256 JWT: access 15 phút + refresh 7 ngày, thu hồi qua bảng `revoked_tokens` khi logout; chưa có endpoint `/auth/refresh` — implemented by TV2 (2026-12-09), see [ADR-005](ADR-005-authentication.md) | Security and client behavior | PROPOSED (owner sign-off pending) |
| DEC-003 | Database migration tool | Flyway — implemented by TV2 (2026-12-09), see [ADR-003](ADR-003-migration-tool.md) and [ADR-004](ADR-004-database-dialect.md) | Schema lifecycle | PROPOSED (owner sign-off pending) |
| DEC-004 | File storage | Local storage for demo; abstraction for later object storage | Media upload and deployment | PROPOSED |
| DEC-005 | AI job execution | In-process worker initially; queue if needed later | Async reliability | OPEN |
| DEC-006 | Device communication | HTTP initially vs MQTT | Simulator and future hardware | OPEN |
| DEC-007 | Device authentication | Pre-shared per-device token trong header `X-Device-Token` (cấp qua POST /devices, so sánh constant-time); chưa hash at-rest — implemented by TV2 (2026-12-09), see [ADR-005](ADR-005-authentication.md) | Prevent spoofed telemetry | PROPOSED (owner sign-off pending) |
| DEC-008 | Sensor sampling interval | Configure per simulator/device | Forecasting and freshness | OPEN |
| DEC-009 | Flock-house assignment | One active flock per house is proposed | Data integrity and occupancy | OPEN |
| DEC-010 | Flock daily records | One aggregate/day vs multiple shifts | Reporting and data model | OPEN |
| DEC-011 | Simulation clock | Global demo clock vs per-flock simulation date | Reproducible demo | OPEN |
| DEC-012 | Model choice | Select after dataset/license/hardware evaluation | AI feasibility | OPEN |
| DEC-013 | CV region overlap | Center-point assignment recommended as simple default | Region count consistency | OPEN |
| DEC-014 | Forecast horizon | 5–15 minutes stated in baseline; exact horizons TBD | Model input/output | OPEN |
| DEC-015 | Automatic safe state | Define per actuator and failure mode | Control safety | OPEN |
| DEC-016 | Threshold source | Versioned, cited husbandry configuration; no hardcoded universal values | Animal welfare and control | OPEN |
| DEC-017 | Android/Desktop delivery | Web first; confirm whether both are mandatory for final evaluation | Scope and workload | OPEN |
| DEC-018 | Alert lifecycle enums | Proposed enum in [Backend Spec](../specifications/backend/BACKEND_SPECIFICATION.md) | API/UI consistency | OPEN |
| DEC-019 | Data retention | Raw telemetry/media/AI artifact retention | Storage and performance | OPEN |
| DEC-020 | User scope model | Role + farm/house assignment | Authorization model | OPEN |

## 3. Decision record template

```markdown
### DEC-XXX — [Decision title]
- Status: OPEN / APPROVED / REJECTED / SUPERSEDED
- Date:
- Owner:
- Context:
- Options:
- Recommendation:
- Consequences:
- Affected documents:
- Approval:
```

## 4. Rules for closing a decision

A decision is `APPROVED` only when the project owner confirms it. After approval:
- Update this table.
- Update the affected specification.
- Add ADR if it changes architecture.
- Update API/database/test contracts where needed.