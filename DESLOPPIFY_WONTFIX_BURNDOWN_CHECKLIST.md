# Desloppify Wontfix Debt Burn-Down Checklist

Last updated: 2026-02-17
Branch: `chore/desloppify-wontfix-roadmap`
Baseline commit: `ab22270`

## Baseline Snapshot (Completed)

- [x] `npm run test:all` executed on baseline.
- [x] Baseline branch created and pushed.
- [x] Baseline failures documented in commit message:
  - `src/lib/scheduler.test.ts` (`getNextRuns` timezone expectation mismatch)
  - `src/app/workflows/search-sort.test.tsx` (`workflows.filter is not a function`)

## Current Debt Inventory

Total `wontfix`: **282**

- `smells`: 135
- `test_coverage`: 118
- `structural`: 17
- `flat_dirs`: 3
- `react`: 3
- `naming`: 2
- `props`: 2
- `dupes`: 1
- `single_use`: 1

Key hotspots by finding count:

- `src/app/settings/page.tsx` (7)
- `src/app/workflows/[id]/page.tsx` (6)
- `src/components/autopilot-dashboard.tsx` (6)
- `src/lib/workflow-engine.ts` (5)
- `src/app/activity/page.tsx` (5)
- `src/app/audit/page.tsx` (5)
- `src/app/api/webhooks/[id]/trigger/route.ts` (5)
- `src/lib/integrations/notifications.ts` (5)

## Working Conventions

Run all commands with `python -m desloppify` because `desloppify` is not currently on PATH in this shell.

Per batch, execute in order:

1. `python -m desloppify scan --path .`
2. `python -m desloppify status`
3. `python -m desloppify next`
4. Implement/fix batch scope
5. `npm run lint`
6. `npm run typecheck`
7. `npm run test:unit`
8. `npm run test:all`
9. Resolve IDs:
   - `python -m desloppify resolve fixed <id>`
   - `python -m desloppify resolve wontfix <id> --note "<specific reason>"`
   - `python -m desloppify resolve false_positive <id>`
10. Re-run `python -m desloppify scan --path .` + `python -m desloppify status`

## Phase 1: Smells + Structural (Architecture Decomposition)

### Objective

Reduce monolithic page complexity and mixed-concern files without changing product behavior.

### Entry Scope

- Detectors: `smells` (135), `structural` (17)
- Priority paths:
  - `src/app/activity/page.tsx`
  - `src/app/audit/page.tsx`
  - `src/app/analytics/page.tsx`
  - `src/app/health/page.tsx`
  - `src/app/incidents/page.tsx`
  - `src/app/integrations/page.tsx`
  - `src/app/sessions/page.tsx`
  - `src/app/settings/page.tsx`

### What This Entails

- Split page files into three layers:
  - Page shell + route wiring
  - Data hooks (`use*Data`, side effects, polling, fetch state)
  - Presentational sections/components
- Move repeated transforms to pure helpers with unit tests.
- Replace inline mega-callbacks with named functions.
- Remove dead branches and unreachable fallback UI blocks.

### Checklist

- [ ] Create top-15 smells file list using `python -m desloppify show smells --status wontfix --top 200`.
- [ ] Batch A (3 files): extract transforms + helpers only.
- [ ] Batch B (3 files): extract data hooks + keep JSX stable.
- [ ] Batch C (3 files): split presentational subcomponents and reduce hook count.
- [ ] Resolve all fixed IDs from Batches A-C.
- [ ] Re-scan and record strict score delta.

### Exit Criteria

- `smells <= 95`
- `structural <= 10`
- No new open findings in `react`

## Phase 2: Test Coverage Debt

### Objective

Convert broad `untested_module`/`untested_critical` debt into deterministic module-level tests.

### Entry Scope

- Detector: `test_coverage` (118)
- Tier-2 priority finding:
  - `test_coverage::src/lib/workflow-nlp.ts::untested_critical`
- Known high-LOC targets:
  - `src/components/autopilot-dashboard.tsx`
  - `src/app/activity/page.tsx`
  - `src/app/analytics/page.tsx`
  - `src/app/alerts/page.tsx`
  - `src/app/api/health/route.ts`

### What This Entails

- Build tests per module around behavior contracts, not snapshots only.
- Add edge/error path assertions for API routes and stateful UI.
- Upgrade low-confidence tests by increasing assertion quality and negative paths.
- Ensure new tests are isolated from time zone/system clock and external side effects.

### Checklist

- [ ] Generate top-20 coverage targets with LOC + risk ranking.
- [ ] Batch D (5 modules): API route tests with auth/error paths.
- [ ] Batch E (5 modules): UI state/search/sort flows.
- [ ] Batch F (5 modules): utility/parser/transform logic.
- [ ] Add regression test for `workflow-nlp` critical branches.
- [ ] Resolve covered findings only after green local validation.

### Exit Criteria

- `test_coverage <= 60`
- `workflow-nlp` no longer marked `untested_critical`
- `npm run typecheck` green after each batch

## Phase 3: React/Props/Dupe/Single-use Cleanup

### Objective

Remove architecture-level churn sources in state shape, prop bloat, and duplicate logic.

### Entry Scope

- Detectors: `react` (3), `props` (2), `dupes` (1), `single_use` (1)
- Concrete IDs:
  - `react::src/app/settings/page.tsx::setHasKey`
  - `react::src/app/settings/page.tsx::bool_state::setIs`
  - `react::src/app/sessions/[id]/page.tsx::setActivities, setHasLoadedMore, setNextPageToken`
  - `props::src/lib/autopilot.ts::AutopilotState`
  - `props::src/lib/store.ts::AppState`
  - `dupes::src/app/activity/page.tsx::activitiesWithOriginator::src/app/audit/page.tsx::activitiesWithOriginator`
  - `single_use::src/components/dashboard-charts.tsx`

### What This Entails

- Replace state synchronization effects with derived state/selectors.
- Split oversized interfaces into cohesive subtypes and composable slices.
- Extract duplicate transform logic into shared helper with tests.
- Remove or inline single-use wrappers where indirection adds no value.

### Checklist

- [ ] Eliminate all `react` findings via derived-state refactors.
- [ ] Split `AppState` and `AutopilotState` into subinterfaces.
- [ ] Consolidate `activitiesWithOriginator` duplication and test shared helper.
- [ ] Resolve single-use finding by inlining or promoting genuine reuse.
- [ ] Re-run workflow + scheduler related test suites.

### Exit Criteria

- `react = 0`
- `props = 0`
- `dupes = 0`
- `single_use = 0`

## Phase 4: Naming + Flat Dirs + Final Structural Residuals

### Objective

Finish repo hygiene and remove broad organizational debt with controlled rename/move waves.

### Entry Scope

- Detectors: `naming` (2), `flat_dirs` (3), residual `structural`
- Current directory findings:
  - `flat_dirs::src/components`
  - `flat_dirs::src/components/ui`
  - `flat_dirs::src/lib`
- Naming findings:
  - `naming::src/components::flat_lower`
  - `naming::src/lib::kebab-case`

### What This Entails

- Define naming conventions per layer and apply in batches.
- Reorganize flat directories by domain (`integrations`, `workflow`, `ui/forms`, etc.).
- Update imports atomically in each move batch.
- Keep moves small to reduce merge conflicts and broken references.

### Checklist

- [ ] Publish naming convention rules for app/components/lib/test files.
- [ ] Move files in 5-10 file batches with immediate import verification.
- [ ] Re-scan after every move batch to catch orphans and false positives.
- [ ] Resolve remaining naming/flat_dirs IDs.
- [ ] Triage final residual structural findings and either fix or re-justify with new notes.

### Exit Criteria

- `naming = 0`
- `flat_dirs = 0`
- `structural <= 3` and each remaining item has explicit owner and milestone

## Weekly Governance Checklist

- [ ] Record strict/overall/objective score trend.
- [ ] Export detector counts by status (`open`, `fixed`, `wontfix`, `false_positive`).
- [ ] Review reopened findings and root cause.
- [ ] Revisit any `wontfix` note older than 14 days.
- [ ] Confirm backlog aligns with active roadmap and ownership.

## Program Completion Criteria

- `wontfix <= 80`
- `strict >= 90`
- `python -m desloppify next` returns no actionable residual debt outside planned milestone scope
- Final report includes baseline vs final scores, detector deltas, and unresolved risk notes
