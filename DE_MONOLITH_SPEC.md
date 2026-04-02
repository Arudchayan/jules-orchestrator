# SPEC: De-Monolith & Complexity Reduction (JulesOrchestrator)

## Goal
Reduce cyclomatic complexity of top offenders to ≤ 10 and function length to ≤ 100 lines.

## Target Offenders (JulesOrchestrator)
1. `src/app/sessions/new/page.tsx` (Complexity: 94)
2. `src/lib/store.ts` (Complexity: 50 in `runWorkflow`)
3. `src/lib/autopilot.ts` (Complexity: 40 in `tick`)
4. `src/lib/cron-description.ts` (Complexity: 44)
5. `src/app/sessions/page.tsx` (Complexity: 33)

## Success Metrics
- [ ] ESLint `complexity` error count: 0
- [ ] Build Time: ≤ 120s
- [ ] INP: ≤ 150ms
