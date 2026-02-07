# QA Report: Jules Orchestrator

Date: 2026-02-08  
Platform: Windows (PowerShell)  

## Environment

- Node.js: v24.13.0
- npm: 11.6.2 (`package.json` pins `npm@11.6.2`)
- Next.js: 15.5.9
- Prisma Client: 5.22.0 (via `prisma generate` during build)
- Vitest: 2.1.9
- Playwright: 1.57.0

Note: npm emitted warnings about an unknown user config key `legacy-peer-dependency` (global/user npm config).

## Install + Build

Commands:

```powershell
npm ci
npm run build
```

Result:

- `npm ci` succeeded.
- `npm run build` succeeded.
- Next.js reports multiple `@typescript-eslint/no-unused-vars` warnings during build (non-blocking).

## Static Checks

Commands:

```powershell
npm run lint
npm run typecheck
```

Result:

- `lint`: passes with warnings (unused vars, and a couple unused eslint-disable directives in perf scripts).
- `typecheck`: passes (`tsc -p tsconfig.typecheck.json --noEmit`).

## Unit + Bench Tests

Commands:

```powershell
npm run test:unit
npm run test:bench
```

Result:

- Unit: 42 files, 233 tests passed.
- Bench: 5 files, 5 tests passed.
- Network/DNS determinism: SSRF/DNS unit tests no longer depend on real DNS (mocked `dns/promises`).

## E2E + A11y (Playwright)

Commands:

```powershell
# Full matrix
npm run test:e2e

# Spot-check after npm ci
npm run test:e2e -- --project=chromium
```

Result:

- Full matrix: 130 tests total, 115 passed, 15 skipped (the skipped set is expected from current Playwright project configuration).
- Chromium-only a11y gate (`@axe-core/playwright`): audited `/`, `/settings`, `/templates`, `/workflows`, `/scheduler`; no serious/critical violations.

Key stability fixes applied:

- E2E storage reset now clears `localStorage` once per test (guarded by `sessionStorage`), avoiding accidental wipes during in-test navigation.
- Sidebar submenu navigation now uses Next `<Link>` (client-side routing) instead of raw `<a>` to prevent full reloads and flaky collapsible state.
- Templates header action buttons now wrap/stack on small screens to avoid overlap/click interception on Mobile Chrome.

## Performance

### API Perf (/api/ping)

Command:

```powershell
npm run perf:ping
```

Result (autocannon against `http://localhost:3005/api/ping`):

- Requests/sec: 766.3
- Latency p50: 53 ms
- Latency p90: 119 ms
- Latency p99: 294 ms
- Errors: 0
- Timeouts: 0

### Lighthouse (Prod Build)

Command:

```powershell
npm run perf:lighthouse
```

Result (scores / 100, served from `http://localhost:3006`):

- `/`
  - desktop: perf 100, a11y 100, best-practices 100, seo 100
  - mobile:  perf 87,  a11y 100, best-practices 100, seo 100
- `/settings`
  - desktop: perf 100, a11y 98, best-practices 100, seo 100
  - mobile:  perf 96,  a11y 98, best-practices 100, seo 100
- `/templates`
  - desktop: perf 100, a11y 98, best-practices 100, seo 100
  - mobile:  perf 96,  a11y 98, best-practices 100, seo 100
- `/workflows`
  - desktop: perf 100, a11y 98, best-practices 100, seo 100
  - mobile:  perf 91,  a11y 98, best-practices 100, seo 100

Artifacts:

- `output/lighthouse/summary.json`
- `output/lighthouse/*.json` (raw lighthouse outputs)

Implementation notes:

- Lighthouse runner uses a dedicated temp dir under `output/lighthouse/tmp` to avoid Windows `EPERM` cleanup failures.
- Local OAuth is bypassed for perf runs via `E2E_BYPASS_AUTH=true` (middleware only honors it for `localhost` / `127.0.0.1`).

## Security / Supply Chain Notes

- `npm ci` reported `8 vulnerabilities (7 moderate, 1 high)`. Recommendation: run `npm audit` and decide whether to `npm audit fix` (or `--force` if acceptable).

## Known Warnings / Follow-ups

- ESLint warnings: many unused vars across the repo (not failing CI right now).
- React Testing Library warnings (`act(...)`) in a couple tests (non-failing).
- Perf scripts: do not run `perf:ping` and `perf:lighthouse` concurrently since they both run `next build` and can race on `.next/` artifacts.

