# DOC-10 — Development & AI Agent Guide

## 1. Purpose

This document defines how human developers and coding agents should work in the repository. It is intended to reduce hallucinated requirements, uncontrolled refactoring and integration mismatches.

## 2. Mandatory context before coding

Before changing code, read:
1. [`README.md`](../README.md)
2. [Project Baseline](../01_PROJECT_BASELINE.md)
3. [`00_PROJECT_GUIDE.md`](../00_PROJECT_GUIDE.md)
4. Relevant sections of [`01_SRS_REQUIREMENTS.md`](../01_SRS_REQUIREMENTS.md)
5. Relevant technical specification
6. [`06_DATABASE_DESIGN.md`](../architecture/DATA_ARCHITECTURE.md) and [`07_API_CONTRACT.md`](../contracts/api/API_CONTRACT.md) if data/API is involved
7. Existing source code and tests

Do not implement from a short task description alone if it conflicts with the documents or existing code.

## 3. Task contract

Every coding task should specify:
- Task ID and objective.
- Requirement IDs.
- In-scope modules/files.
- Out-of-scope changes.
- Expected behavior.
- API/database impact.
- Acceptance criteria.
- Tests to run.
- Dependencies/blockers.

Suggested task template:
```markdown
## TASK-BE-XXX — [Title]
### Objective
### Requirement IDs
### Context documents
### In scope
### Out of scope
### Expected behavior
### API / DB impact
### Acceptance criteria
### Tests
### Risks / TBD
```

## 4. Agent operating rules

An agent must:
- Inspect repository structure before editing.
- Reuse existing conventions and dependencies.
- Make the smallest coherent change.
- Avoid rewriting unrelated files.
- Avoid inventing endpoints, columns, enums or business rules.
- Ask before changing architecture, authentication, database strategy, API contracts or automatic-control safety.
- Never place secrets in source control.
- Add/update tests with behavior changes.
- Update relevant docs when contract or behavior changes.
- Report exactly what was changed and what was not tested.

An agent must not:
- Claim tests passed without running them.
- Claim an integration works when only mocked.
- silently replace real inference with hardcoded results.
- silently replace persistence with in-memory data.
- bypass authorization for convenience.
- let AI call actuator devices directly.
- present simulated/public data as real farm observations.

## 5. Suggested implementation sequence

### Phase 0 — Repository foundation
- Create repository and docs.
- Pin runtime/tool versions.
- Establish environment configuration and secrets handling.
- Add lint/format/build/test commands.

### Phase 1 — Backend foundation
- Spring Boot skeleton.
- MySQL and migrations.
- Common response/error handling.
- Identity, JWT/session design and authorization.
- Audit baseline.

### Phase 2 — Core farm domain
- Farm, house, flock.
- Flock age/simulation date.
- Daily records and events.
- Core APIs and tests.

### Phase 3 — IoT ingestion
- Device registry.
- Telemetry schema and validation.
- Simulator.
- Latest state/history.
- Data quality and threshold alerts.

**Hướng dẫn chạy IoT miễn phí (Wokwi Free + Public Tunnel):**  
Xem [`FREE_IOT_TUNNEL_GUIDE.md`](FREE_IOT_TUNNEL_GUIDE.md) — dùng `cloudflared`/`ngrok` expose `localhost:8080` ra public URL, cấu hình ESP32 gửi HTTP qua tunnel, không cần Wokwi Private Gateway trả phí.

### Phase 4 — Control foundation
- Device adapter.
- Manual control.
- AI-assisted recommendation lifecycle.
- Automatic policy engine.
- Safety checks, feedback, override and audit.

### Phase 5 — AI Service
- Dataset inventory and license review.
- Vision inference baseline.
- Video job pipeline.
- Anomaly and forecasting baselines.
- Evaluation and structured outputs.
- Risk/recommendation integration.

### Phase 6 — Web MVP
- Auth and navigation.
- Farm/house/flock.
- Dashboard and IoT.
- Camera/AI jobs.
- Alerts and control.
- Data provenance indicators.

### Phase 7 — Care, reporting and client expansion
- Feed/water/care.
- Reports.
- Android and Desktop only after Web/API contracts stabilize.

### Phase 8 — Integration and release
- End-to-end tests.
- Performance and failure tests.
- AI evaluation report.
- Demo scripts.
- User/install documentation.

This sequence is a proposed dependency order, not a promise of calendar duration.

## 6. Branch and commit guidance

Suggested branch names:
- `feature/<module>-<short-name>`
- `fix/<module>-<short-name>`
- `docs/<topic>`

Commits should describe one coherent change. Do not mix broad refactors with feature implementation unless explicitly required.

## 7. Review checklist

Reviewer checks:
- Requirement satisfied?
- Scope respected?
- Security and resource authorization correct?
- Data provenance preserved?
- API/database contract compatible?
- Error and edge cases handled?
- Tests meaningful and reproducible?
- Logs free of secrets?
- Automatic-control safety preserved?
- Docs updated?
- No fake or hardcoded success path?

## 8. Completion report format

```markdown
## Completed
- ...

## Files changed
- ...

## Requirements addressed
- ...

## Tests executed
- Command:
- Result:

## Not tested / limitations
- ...

## Contract or schema changes
- ...

## Follow-up tasks
- ...
```

## 9. Definition of Done

A task is done only when implementation, tests, documentation and review evidence are aligned. “Code written” is not equivalent to “feature completed”.

## Kế hoạch triển khai

Xem chi tiết tại [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md).