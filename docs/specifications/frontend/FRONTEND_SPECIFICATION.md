# DOC-08 — Frontend Specification

## 1. Role

React + TypeScript Web is the primary MVP client. It consumes Backend APIs and does not implement authoritative business rules, permission decisions or automatic-control logic.

Android and Desktop are later clients:
- Android: Kotlin app focused on monitoring, alerts, flock overview and authorized control.
- Desktop: Electron wrapper of the Web UI; avoid duplicating business logic.

## 2. Main navigation

1. Dashboard
2. Farm & Houses
3. Flocks
4. IoT Monitoring
5. Camera & AI Analysis
6. AI Insights
7. Alerts
8. Device Control
9. Care & Knowledge
10. Reports
11. User / Administration (role-dependent)

## 3. Screen requirements

### Dashboard
- Farm/house/flock summary.
- Current sensor values with freshness/quality indicators.
- Active device states.
- Open alerts and severity.
- Latest AI analysis and prediction.
- Data-source labels.

### Farm & House
- Farm list/detail.
- House list/detail.
- Device and sensor assignment.
- Configured threshold/policy summary.

### Flocks
- Flock list and status.
- Create/edit flock.
- Flock detail with age, stage, count and history.
- Daily feed/water/care records.
- Visible simulation date when demo time is being used.

### IoT Monitoring
- Latest values.
- Time-series chart and range filter.
- Sensor online/stale/offline/error status.
- Clearly distinguish data-quality issue from environmental threshold warning.

### Camera & AI
- Media upload and source metadata.
- Analysis type selection.
- Job state: queued/running/succeeded/failed.
- Annotated frame/video preview.
- Detection count per frame and region distribution.
- Model/version and limitations.

### AI Insights
- Anomaly, forecast, risk and recommendation.
- Show supporting measurements, timestamps and model version.
- Display uncertainty/limitations where returned.
- No diagnosis or medication instruction.

### Alerts
- Filter by status, severity, house and date.
- Detail view with evidence.
- Acknowledge and update status.
- Show who handled it and when.

### Device Control
- Current mode: MANUAL / AI_ASSISTED / AUTOMATIC.
- Current device state.
- Manual command controls.
- AI recommendation acceptance/rejection.
- Automatic policy summary and enable/disable control.
- Safety/connection status.
- Command history and manual override.

### Care & Knowledge
- Schedules, records and reminders.
- Curated information with source and updated date.
- Clear disclaimer for veterinary guidance.

### Reports
- Flock timeline.
- Environment trend.
- Feed/water records.
- Alerts and control history.
- AI experiment summaries where authorized.

## 4. UI state handling

Every data-driven screen must support:
- Loading.
- Empty state.
- Error state with retry where safe.
- Stale data state.
- Permission denied.
- Partial data.
- Simulated/public/inferred source labels.

For async analysis:
- Do not block the page waiting for completion.
- Poll or refresh job status using a bounded strategy.
- Allow navigation away and return to the job.
- Do not show a result until job state is SUCCEEDED and result schema is valid.

## 5. UX and safety

- Automatic mode must be visually unmistakable and show the active policy.
- Manual override must be accessible to authorized users.
- Disable command controls when device is unavailable or state is unknown, unless an explicitly safe recovery action is supported.
- Confirm high-impact actions.
- Never imply an AI recommendation has been executed before Backend confirms command outcome.
- Label simulated data persistently, not only in a tooltip.

## 6. Frontend structure proposal

```text
src/
├── app/
├── components/
├── features/
│   ├── auth/
│   ├── dashboard/
│   ├── farms/
│   ├── flocks/
│   ├── iot/
│   ├── media-ai/
│   ├── alerts/
│   ├── control/
│   ├── care/
│   └── reports/
├── services/
├── hooks/
├── types/
├── routes/
└── utils/
```

Use feature-based organization. Keep API client/types separate from UI components. Avoid duplicating API contract types manually where generated OpenAPI types become available.

## 7. Accessibility and responsive behavior

- Use semantic controls and labels.
- Do not encode severity only by color.
- Charts need labels/legends and accessible summaries.
- Layout should remain usable at laptop and tablet widths.
- Mobile-specific UX belongs primarily to Android phase; Web should still avoid broken narrow layouts.

## 8. Frontend Definition of Done

- All states implemented.
- API errors surfaced clearly.
- Role-based UI visibility is consistent with Backend authorization (but not a substitute for it).
- No fake success state.
- Simulated/public/AI-inferred data visibly labeled.
- Critical flows tested manually or automatically.