# ADR-014: Forecasting Parameters

**Status:** Accepted
**Date:** 2026-12-05
**Deciders:** AI Lead (TV1), Tech Lead (TV2)

## Context

Time-series forecasting for temperature and humidity needs defined parameters before implementation. AI_SPEC §7 states horizon, sampling interval, and minimum history are TBD (DEC-014).

## Decision

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| **Default Horizon** | 10 minutes | Balance of actionable lead time vs accuracy decay |
| **Horizon Range** | 5–15 minutes | Per Project Baseline; configurable per request |
| **Sampling Interval** | 1 minute | Matches typical sensor reporting rate |
| **Minimum History** | 60 minutes | 60 points at 1-min interval for statistical baselines |
| **Evaluation Split** | Chronological 70/15/15 | Train/Val/Test — no random split for time series |
| **Baselines** | Persistence, MA(10), SES(0.3) | Must beat these for model acceptance |

## Consequences

### Positive
- **Actionable** — 10-min horizon allows ventilation adjustments before threshold breach
- **Standardized** — All models evaluated on same horizon/sampling
- **Sufficient data** — 60-min history enables MA, SES, ARIMA baselines
- **Proper evaluation** — Chronological split prevents leakage

### Negative
- **Short horizon** — Not suitable for long-term planning (not in scope)
- **High frequency** — 1-min sampling requires reliable sensor connectivity
- **Minimum history** — New houses need 1 hour before forecasts available

## Implementation

```python
# app/schemas/timeseries.py
class ForecastRequest(BaseModel):
    horizon_minutes: int = Field(default=10, ge=5, le=60)
    history: List[TelemetryPoint] = Field(min_length=30)  # 30 for MA/SES, 60 preferred

# app/pipelines/forecasting/persistence.py
DEFAULT_HORIZON_MIN = 10
DEFAULT_SAMPLING_INTERVAL_MIN = 1
MIN_HISTORY_POINTS = 60
```

## Alternatives Considered

| Parameter | Considered | Verdict |
|-----------|------------|---------|
| Horizon 30 min | For daily planning | Rejected — accuracy too low, not in MVP scope |
| Sampling 5 min | Reduce data volume | Rejected — loses resolution for fast temp changes |
| Min history 30 min | Faster startup | Rejected — insufficient for MA/SES stability |

## References

- AI_SPECIFICATION.md §7 (Forecasting)
- Project Baseline — "5–15 minutes"
- DEC-001 (UUID) — Forecast records use UUID