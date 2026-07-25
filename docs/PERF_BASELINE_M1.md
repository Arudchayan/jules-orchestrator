# Month 1 Perf Baseline

Month 1 Workstream F establishes a lightweight baseline for the new inbox-first
surface. The goal is to capture repeatable local evidence before tightening CI
gates.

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

Route placeholders live in `perf.budgets.json` under `routes`:

- `/inbox` uses the global desktop/mobile Lighthouse thresholds while the inbox
  page is still being baselined.
- `/setup` is slightly stricter because the setup form is a smaller route with
  fewer dynamic cards.

Current placeholder targets:

| Route | Device | Performance | Accessibility | LCP | CLS | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `/inbox` | Desktop | 85 | 90 | 2500 ms | 0.1 | 300 ms |
| `/inbox` | Mobile | 70 | 90 | 3000 ms | 0.1 | 500 ms |
| `/setup` | Desktop | 90 | 90 | 2200 ms | 0.1 | 250 ms |
| `/setup` | Mobile | 75 | 90 | 2800 ms | 0.1 | 450 ms |

## E2E baseline checks

Run the focused inbox/setup Playwright smoke when browsers are installed:

```bash
npm run test:e2e:inbox
```

The spec uses `E2E_BYPASS_AUTH` from `playwright.config.ts`, mocks the Jules
sessions catalog to an empty response, and verifies:

- `/setup` loads with the main landmark, primary navigation, and API key setup
  UI.
- `/inbox` loads with an empty catalog state.
- `/` redirects to `/inbox`; dashboard charts are not on the default route.
- `/dashboard` still renders the dashboard chart cards.
- `/setup` and `/inbox` have no serious or critical axe violations in Chromium.
