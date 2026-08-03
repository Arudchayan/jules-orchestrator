# Month 1 Perf Baseline

Month 1 Workstream F establishes a lightweight baseline for the new inbox-first
surface. The checks below are intentionally local and deterministic: they define
the accepted route budgets, smoke coverage, polling-byte target, and bundle gate
that CI can tighten later.

## Run a snapshot

```bash
npm run perf:snapshot
```

For a fuller local artifact that includes benchmarks and ping checks after a
production build:

```bash
npm run build
npm run perf:snapshot:full
```

The snapshot script reports environment metadata and available `.next` artifact
sizes. Store or compare the JSON output when assessing regressions.

## Inbox budgets

Accepted route targets live in `perf.budgets.json` under `routes`:

| Route | Device | Performance | Accessibility | LCP | CLS | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `/inbox` | Desktop | 85 | 90 | 2500 ms | 0.1 | 300 ms |
| `/inbox` | Mobile | 70 | 90 | 3000 ms | 0.1 | 500 ms |
| `/setup` | Desktop | 90 | 90 | 2200 ms | 0.1 | 250 ms |
| `/setup` | Mobile | 75 | 90 | 2800 ms | 0.1 | 450 ms |

Inbox-specific Month 1 targets:

- INP: <= 200 ms for list filtering, repo group changes, and hover actions.
- Polling bytes: `/inbox` should prefer `/api/inbox/cards` snapshots and fall
  back to live Jules only when snapshots are unavailable. The Month 1 accepted
  target is <= 50 KiB/minute while idle on an empty catalog.
- Large lists: list rendering virtualizes when more than 100 cards are visible.

## E2E baseline checks

Run the focused inbox/setup Playwright smoke in Chromium:

```bash
npm run test:e2e:inbox
```

Run all configured browsers when validating a release candidate:

```bash
npm run test:e2e
```

`playwright.config.ts` defines Chromium, Firefox, WebKit, Mobile Chrome, and
Mobile Safari projects. The focused inbox script pins Chromium because axe is
run there and because it is fast enough for per-PR smoke. The spec uses
`E2E_BYPASS_AUTH` from `playwright.config.ts`, mocks snapshot-card fallback and
the Jules sessions catalog to empty responses, and verifies:

- `/setup` loads with the main landmark, primary navigation, and API key setup
  UI.
- `/inbox` loads with an empty catalog state.
- `/` redirects to `/inbox`; dashboard charts are not on the default route.
- `/dashboard` still renders the dashboard chart cards.
- `/setup` and `/inbox` have no serious or critical axe violations in Chromium.

## Inbox bundle gate

After a production build, run:

```bash
npm run inventory:bundle-inbox
```

The gate checks the built inbox route artifact against
`INBOX_BUNDLE_BUDGET_BYTES` (default: 220 KiB). If build artifacts are missing,
the command reports a skipped check so local script inventory remains usable.

## Data-plane maintenance checks

Month 1 data-plane scripts:

```bash
npm run sync:jules
npm run telemetry:retention
npm run telemetry:dq
npm run fixtures:record-jules -- --output fixtures/jules/sessions-list.recorded.json
```

- `sync:jules` no-ops without `DATABASE_URL`/`JULES_API_KEY`; with both set it
  fetches Jules sessions, upserts snapshots, records state transitions, updates
  `IngestCursor`, and backs off on 429.
- `telemetry:retention` applies the 30-day raw retention concept by deleting old
  operator events/transitions and clearing stale snapshot `rawJson` while
  preserving aggregate columns.
- `telemetry:dq` fails on null snapshot `updateTime` rows or orphan transition
  session IDs.
- `fixtures:record-jules` records live Jules list payloads for offline contract
  tests; `fixtures/jules/sessions-list.sample.json` is the checked-in sample.
