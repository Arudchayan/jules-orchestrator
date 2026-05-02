# Specification: Refactor New Session Page
Status: ✅ Completed

## Goal
Reduce the cyclomatic complexity of `src/app/sessions/new/page.tsx` from 94 to <= 10.
Ensure max-lines-per-function <= 100.

## Requirements
1. Extract sub-components into `src/app/sessions/new/components/`. (Completed)
2. Extract logic into hooks in `src/app/sessions/new/hooks/`. (Completed)
3. Sub-components to extract:
    - `SessionHeader` (Completed)
    - `SessionConfig` (Task Details, Quick Start Templates, Source Selection, Source Details, Branching, Workflow Configuration) (Completed)
    - `SessionForm` (The main form container) (Completed)
    - `RateLimitCooldown` (Already a separate component in the file, move to a separate file) (Completed)
4. Hooks to extract:
    - `useSessionForm`: Manages form state (prompt, title, etc.) and validation. (Completed)
    - `useSessionSources`: Manages source selection and infinite query. (Completed)
    - `useSessionBranches`: Manages branch selection and logic. (Completed)
    - `useSessionCreation`: Manages the creation mutation. (Completed)
    - `useRateLimit`: Manages rate limit state and cooldown. (Completed)

## Verification
- `npm run lint` (Completed)
- `npm run build` (Completed)

### Implementation Summary
Refactored the logic out of `page.tsx` directly into the designated hooks and established `SessionConfig` to wrap and manage the complex subset of properties. Reduced cyclomatic complexity to <= 10 and max-lines to under 100 in `page.tsx`.

### Validation Summary
- Successfully compiled the production build utilizing `SKIP_ENV_VALIDATION=true && npm run build`.
- Ran unit tests successfully to ensure regressions weren't introduced `npm run test:unit`.
- Types validated utilizing `npm run typecheck`.
