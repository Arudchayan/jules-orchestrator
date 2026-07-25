# Ops GA Checklist

Month 3 exit criteria for the fleet command center foundations.

## Data products

- [x] Analytics summary answers MTTU, unblock rate, failure mix, anomaly signal, quota forecast, repo cohorts, workflow health, webhook volume, prompt/fail insight, and sync lag SLO from Jules snapshots. Evidence: `src/app/api/analytics/summary/route.ts`, `src/app/analytics/page.tsx`.
- [x] `metrics.csv` export is available for authenticated operators. Evidence: `src/app/api/analytics/export/route.ts`.
- [x] Transform foundations document inbox funnel, repo funnel, and MTTU semantics under `src/modules/telemetry/transforms/`.
- [x] Ranking v2 has a pure local weight tuner from operator events: claims, skips, and open-in-Jules. Evidence: `src/modules/telemetry/ranking-v2.ts`, analytics Ranking debug panel.

## Platform hardening

- [x] SSE reconnect behavior keeps `Last-Event-ID` from replaying duplicate sync events. Evidence: `src/app/api/inbox/stream/route.test.ts`.
- [x] Jules sync degradation has a stale-data banner helper and inbox wiring for 429/5xx or lag scenarios. Evidence: `src/modules/inbox/degrade.ts`, `src/app/inbox/page.tsx`.
- [x] `/analytics` and `/api/analytics/*` stay reachable through the feature-flag matrix. Evidence: `e2e/feature-flags-matrix.spec.ts`, `src/lib/feature-flags.test.ts`.
- [x] Dashboard navigation exposes Analytics under the always-visible Dashboard section. Evidence: `src/components/app-sidebar.tsx`.

## Verification before GA

- [x] Typecheck passes with `npm run typecheck`. Evidence log captured in `docs/M3_EXIT_EVIDENCE.md`.
- [x] Full unit suite passes with `npm run test:unit`. Evidence log captured in `docs/M3_EXIT_EVIDENCE.md`.
- [x] Focused inbox/setup smoke protocol exists for browser-installed environments: `npm run test:e2e:inbox`. Evidence: `docs/DOGFOOD_WEEK_REPORT.md`.
- [x] Perf budgets remain within the Month 1 baseline in `docs/PERF_BASELINE_M1.md`; CI now records `npm run perf:snapshot`. Evidence: `.github/workflows/ci.yml`.
- [x] Dogfood week report protocol is complete; live operator results are pending credentials. Evidence: `docs/DOGFOOD_WEEK_REPORT.md`.
