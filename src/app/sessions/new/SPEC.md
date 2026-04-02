# Specification: Refactor New Session Page

## Goal
Reduce the cyclomatic complexity of `src/app/sessions/new/page.tsx` from 94 to <= 10.
Ensure max-lines-per-function <= 100.

## Requirements
1. Extract sub-components into `src/app/sessions/new/components/`.
2. Extract logic into hooks in `src/app/sessions/new/hooks/`.
3. Sub-components to extract:
    - `SessionHeader`
    - `SessionConfig` (Task Details, Quick Start Templates, Source Selection, Source Details, Branching, Workflow Configuration)
    - `SessionForm` (The main form container)
    - `RateLimitCooldown` (Already a separate component in the file, move to a separate file)
4. Hooks to extract:
    - `useSessionForm`: Manages form state (prompt, title, etc.) and validation.
    - `useSessionSources`: Manages source selection and infinite query.
    - `useSessionBranches`: Manages branch selection and logic.
    - `useSessionCreation`: Manages the creation mutation.
    - `useRateLimit`: Manages rate limit state and cooldown.

## Verification
- `npm run lint`
- `npm run build`
