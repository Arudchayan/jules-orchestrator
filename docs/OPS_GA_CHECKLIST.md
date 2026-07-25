# Ops GA Checklist

Month 3 exit criteria for the fleet command center foundations.

## Data products

- [ ] Analytics summary answers MTTU, unblock rate, failure mix, anomaly signal, and quota forecast from Jules snapshots.
- [ ] `metrics.csv` export is available for authenticated operators.
- [ ] Transform foundations document inbox funnel and MTTU semantics under `src/modules/telemetry/transforms/`.
- [ ] Ranking v2 has a pure local weight tuner from operator events: claims, skips, and open-in-Jules.

## Platform hardening

- [ ] SSE reconnect behavior keeps `Last-Event-ID` from replaying duplicate sync events.
- [ ] Jules sync degradation has a stale-data banner helper for 429/5xx or lag scenarios.
- [ ] `/analytics` and `/api/analytics/*` stay reachable through the feature-flag matrix.
- [ ] Dashboard navigation exposes Analytics under the always-visible Dashboard section.

## Verification before GA

- [ ] Typecheck passes with `npm run typecheck`.
- [ ] Full unit suite passes with `npm run test:unit`.
- [ ] Focused inbox/setup smoke passes when browsers are installed: `npm run test:e2e:inbox`.
- [ ] Perf budgets remain within the Month 1 baseline in `docs/PERF_BASELINE_M1.md`.
- [ ] Dogfood week report confirms operators can triage without Jules web except deep diffs.
