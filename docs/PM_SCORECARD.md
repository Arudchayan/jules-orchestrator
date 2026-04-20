# Ruthless PM scorecard (independent rubric)

This document defines how to score delivery quality using **artifacts anyone can inspect**, not narrative self-assessment. A “ruthless PM” score here means: the number reflects **measured or binary outcomes** tied to evidence (logs, files, HTTP responses, script output). It is **not** a vibes score and must **not** be circular—for example, you must never justify a high score because “we aimed for 99/100.” The only valid reasoning is: *this criterion’s evidence shows pass/fail or a value vs an explicit threshold.*

## Independence (how scores are grounded)

Scores are computed from **externalized evidence**, not from team confidence alone:

1. **Automation**: CI job result (green/red), command exit codes (`npm run lint`, `npm run test:all`, etc.), saved logs or artifacts from those runs.
2. **Performance / reliability probes**: Output from repo scripts (e.g. Lighthouse JSON, load-test summaries, ping JSON) compared to written thresholds in this file or in the script’s documented expectations.
3. **Deploy / uptime checks**: HTTP responses and timestamps from production or staging URLs (e.g. health/ping endpoints), plus monitoring incident history where available.
4. **Manual but still auditable**: A dated checklist with URLs or screenshots attached to the release record (ticket, PR description, or runbook)—the score comes from the checklist being complete and reviewable, not from memory.

If evidence is missing, the criterion scores **unknown / fail** until evidence exists. “We usually pass” is not evidence.

## How to aggregate (non-circular)

- Assign each criterion a **weight** (suggested below). Weights sum to 100 for a percentage-style rollup; adjust weights per program, but keep them **fixed before** measuring a release.
- For each criterion, record **status**: `pass`, `fail`, or `na` (with justification), plus **evidence** (link to CI run, path to saved JSON, PR attachment).
- **Raw score** = Σ (weight × 1 if pass, 0 if fail, optional 0.5 if “warn” if you define warn rules in advance). `na` excludes that weight from numerator and denominator **only if** the `na` rule was defined before scoring (e.g. “no staging URL this week”).
- **Never** set weights or thresholds after seeing results to hit a target total—that is circular tuning.

## Rubric tables

### Continuous integration and build

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| CI / deploy pipeline completes | Latest production (or release candidate) build finished successfully; no failed required checks on the merge commit | Hosting provider build logs (e.g. Vercel), or attached CI log archive; merge commit SHA | 12 |
| Required check command parity | Same command sequence used locally matches what gatekeepers expect on merge | `package.json` → `test:all` script; document any extra gates in PR template | 3 |

### Static analysis and types

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| ESLint clean | `npm run lint` exits 0 on the scored commit | Local/CI log; `eslint.config.mjs` | 6 |
| Typecheck clean | `npm run typecheck` exits 0 | `package.json` script → `tsconfig.typecheck.json`; CI/local log | 6 |

### Tests

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| Unit + bench gate | `npm run test:unit` and `npm run test:bench` (or full `npm run test:all`) exit 0 | `package.json` scripts; Vitest output | 10 |
| E2E / smoke where applicable | `npm run test:e2e` (or agreed subset) exits 0 against a defined base URL | `playwright.config.ts`; run log with `PW_BASE_URL` / port noted | 8 |

### Performance scripts

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| Production build succeeds | `npm run build` exits 0 (with documented env for DB if required) | Build log; `AGENTS.md` gotchas on `DATABASE_URL` | 5 |
| Perf ping / load script | `npm run perf:ping` per script contract (build + scripted requests) meets thresholds you record in the release notes | `scripts/perf-ping.mjs`; command log | 4 |
| Lighthouse / snapshot | `npm run perf:lighthouse` and/or `npm run perf:snapshot` outputs saved; compare to pre-declared budgets (LCP, CLS, etc.) | `scripts/lighthouse.mjs`, `scripts/perf-snapshot.mjs`; JSON/HTML artifacts | 4 |

### Uptime, ping, and readiness

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| HTTP readiness | `GET /api/ping` returns 200 and JSON includes expected fields (`ok`, `db`, `timestamp`, etc.) from the deployed environment | `src/app/api/ping/route.ts`; curl/browser or monitor check log | 5 |
| Error budget / incidents (if tracked) | Incident count or downtime minutes for the scoring window vs SLO | Ticketing or status page; attach summary link | 5 |

### Security headers and transport

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| Security headers present | Response headers on representative pages include HSTS, `X-Frame-Options`, `X-Content-Type-Options`, CSP, etc., as shipped | `next.config.ts` `headers()`; live response capture or securityheaders.com-style scan output archived with the release | 5 |

### Feature-flag policy

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| Flags documented and enforced | Env vars and built-in disabled features documented; disabled features return 403/blocked routes as specified | `docs/FEATURES_AND_MOCKS.md`, `AGENTS.md` (Feature flags); `src/lib/feature-flags.ts` | 4 |
| Release QA for enabled surface | Checklist: each **enabled** nav item / route exercised; broken items explicitly flagged or moved to disabled | Same docs; dated checklist in PR/release | 4 |

### Placeholder UI and mocks

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| No shipping placeholders in customer paths | Search and review: “TODO”, “lorem”, “coming soon”, empty stubs in primary flows; either removed or behind flags with evidence | PR diff + optional `rg`/inventory output attached to release | 4 |
| Mocks labeled and scoped | Integration mocks and demo data clearly separated from production paths per project docs | `docs/FEATURES_AND_MOCKS.md` | 3 |

### Observability

| Criterion | How to verify | Evidence source | Weight (optional) |
|-----------|---------------|------------------|-------------------|
| Structured server logging | API routes log errors with context (no silent failures in reviewed samples) | `src/lib/logger.ts` (pino); sample log lines from staging for a forced error path | 4 |
| Health / diagnostics endpoints | Documented health or diagnostics routes respond usefully for operators | e.g. `src/app/api/health/route.ts`, `/api/ping`; probe output | 4 |

---

**Total suggested weight**: 100 (adjust in your release process, **before** scoring, if the product omits E2E, perf, or incidents).

## Anti-patterns (automatic deduction or fail)

- Claiming “green” without a retrievable log or SHA.
- Changing thresholds in the same conversation as the score.
- Scoring “observability” from intent (“we will add metrics”) instead of log or dashboard evidence.

## Related project docs

- `AGENTS.md` — commands, flags, deploy checks.
- `docs/FEATURES_AND_MOCKS.md` — feature flags and mocks policy.
