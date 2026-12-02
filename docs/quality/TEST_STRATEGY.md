# DOC-09 — Test Strategy & Acceptance

## 1. Test levels

- Unit tests: domain rules, services, validators, AI preprocessing and policy evaluation.
- Integration tests: DB repositories, REST endpoints, AI client, device adapter.
- Contract tests: Backend ↔ AI Service and Client ↔ Backend schemas.
- End-to-end tests: create flock → ingest telemetry → alert → control → verify history.
- AI evaluation: fixed dataset split and reproducible metrics.
- Manual demo tests: Wokwi/simulator scenarios and UI workflow.

## 2. Requirement-based acceptance

| Area | Acceptance evidence |
|---|---|
| Authentication | valid/invalid login, locked account, unauthorized access |
| Authorization | role and house-scope tests |
| Farm/House | create/update and validation tests |
| Flock | create, age calculation, daily records, events, close |
| IoT | valid, duplicate, stale, malformed, out-of-order telemetry |
| Vision | sample image/video inference, boxes, count/frame, region result |
| Anomaly | labeled normal/anomaly test set, F1 and false alert rate |
| Forecast | MAE/RMSE and baseline comparison |
| Alerts | evidence, deduplication, acknowledgement and resolution history |
| Manual control | command accepted, state feedback and audit |
| AI-assisted | accept/reject recommendation and command trace |
| Automatic | autonomous rule execution, safety block, override, timeout |
| Frontend | loading/empty/error/stale/permission states |
| Data provenance | source labels persisted and visible |

## 3. Critical test scenarios

### TC-IOT-001 — Valid telemetry
Given a registered device and valid payload, when telemetry is submitted, then the reading is stored and latest state is updated.

### TC-IOT-002 — Duplicate telemetry
Given a previously accepted messageId, when the same message is submitted again, then it is not counted as a second distinct reading.

### TC-IOT-003 — Stale sensor
Given a sensor exceeds freshness limit, when Automatic mode evaluates policy, then the reading is not used for normal actuation and a data-quality event is recorded.

### TC-CV-001 — Detection count semantics
Given a video with multiple sampled frames, when detection runs, then per-frame counts are returned and the UI does not label their sum as unique flock size.

### TC-AI-001 — Forecast baseline
Given a chronological evaluation dataset, when the forecasting model is evaluated, then MAE/RMSE and baseline metrics are reported for the same split and horizon.

### TC-CTRL-001 — Manual command
Given an authorized user and available device, when a valid command is sent, then command status and device feedback are recorded.

### TC-CTRL-002 — AI-assisted approval
Given an AI recommendation, when user rejects it, then no actuator command is dispatched.

### TC-CTRL-003 — Automatic rule
Given Automatic mode enabled, valid fresh sensor data and a configured policy condition, when the condition is met, then Control Service dispatches the allowed command without per-command user confirmation.

### TC-CTRL-004 — Safety block
Given invalid/stale sensor data or a safety-bound violation, when a policy condition appears to request actuation, then the command is blocked or safe fallback is applied according to approved policy; the decision is logged.

### TC-CTRL-005 — Manual override
Given Automatic mode active, when an authorized user overrides it, then the override is applied, audited and prevents conflicting automatic action according to policy.

## 4. AI metric reporting

Vision:
- Precision, Recall, mAP with IoU threshold stated.
- Counting MAE only where ground truth count exists.
- Include examples of occlusion, crowding and failure cases.

Anomaly:
- Precision, Recall, F1.
- False alerts per hour/day or equivalent time window.
- Detection delay where ground truth timestamps exist.

Forecast:
- MAE, RMSE.
- Persistence/moving-average baseline.
- Results by forecast horizon.

Never invent a target score before evaluation. Report dataset size, split strategy, hardware, model version and limitations.

## 5. Security tests

- Missing/invalid/expired token.
- Role escalation attempts.
- Cross-house data access.
- Upload unauthorized file type/oversized file.
- Injection and validation tests.
- Secret leakage in logs.
- Unauthorized manual/automatic mode change.

## 6. Release gate

A release candidate is accepted only when:
- Critical requirements have linked passing tests.
- No known critical security or control-safety defect remains.
- Database migration works from clean state.
- API contract is documented.
- AI evaluation is reproducible.
- Demo scenarios are repeatable.
- Known limitations are documented.