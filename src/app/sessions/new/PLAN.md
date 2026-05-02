# Implementation Plan: Refactor New Session Page
Status: ✅ Completed

## Phase 1: Preparation
1. Create `src/app/sessions/new/components/` directory. (Completed)
2. Create `src/app/sessions/new/hooks/` directory. (Completed)

## Phase 2: Logic Extraction (Hooks)
1. **Extract `useRateLimit`**: (Completed)
    - Handle `cooldownExpired`, `initialTime`, `lastReset`, `isCooldownActive`.
    - Provide `onExpire` callback.
2. **Extract `useSessionForm`**: (Completed)
    - Manage `prompt`, `title`, `sourceFilter`, `requireApproval`, `autoCreatePR`, `showErrors`.
    - Handle validation logic and return `validationErrors` and `isFormValid`.
3. **Extract `useSessionSources`**: (Completed)
    - Manage `selectedSource`, `sourceFilter`.
    - Use `useInfiniteQuery` for sources and `useQuery` for source details.
4. **Extract `useSessionBranches`**: (Completed)
    - Manage `branch`, `branchMode`, `newBranchName`.
    - Provide branch options and validation logic.
5. **Extract `useSessionCreation`**: (Completed)
    - Use `useMutation` for creating sessions.

## Phase 3: Component Extraction
1. **Move `RateLimitCooldown`** to `src/app/sessions/new/components/RateLimitCooldown.tsx`. (Completed)
2. **Extract `SessionHeader`** to `src/app/sessions/new/components/SessionHeader.tsx`. (Completed)
3. **Extract `TaskDetails`** to `src/app/sessions/new/components/TaskDetails.tsx`. (Completed)
4. **Extract `QuickStartTemplates`** to `src/app/sessions/new/components/QuickStartTemplates.tsx`. (Completed)
5. **Extract `SourceSelection`** to `src/app/sessions/new/components/SourceSelection.tsx`. (Completed)
6. **Extract `SourceDetails`** to `src/app/sessions/new/components/SourceDetails.tsx`. (Completed)
7. **Extract `BranchSelection`** to `src/app/sessions/new/components/BranchSelection.tsx`. (Completed)
8. **Extract `WorkflowSettings`** to `src/app/sessions/new/components/WorkflowSettings.tsx`. (Completed)
9. **Extract `SubmitButton`** to `src/app/sessions/new/components/SubmitButton.tsx`. (Completed)

## Phase 4: Refactor `page.tsx`
1. Re-assemble the page using the newly created hooks and components. (Completed: extracted SessionConfig to aggregate form properties and reduced page.tsx lines from 129 to 74, reducing complexity drastically).
2. Ensure the main `NewSessionPage` component is simple and clean. (Completed)

## Phase 5: Verification
1. Run `npm run lint`. (Completed)
2. Run `npm run build`. (Completed)
3. Fix any issues. (Completed)

### Implementation Summary
Extracted sub-components and hooks were integrated into a unifying `SessionConfig` component to pass down necessary state variables more efficiently. `page.tsx` is now simplified to strictly handle data aggregation via hooks and triggering mutations.

### Validation Summary
- `npm run lint`: Successfully linted `page.tsx` and `SessionConfig.tsx` without triggering `max-lines-per-function` or `complexity` thresholds.
- `npm run typecheck`: Successfully executed without type errors.
- `npm run test:unit`: All 297 tests passed successfully.
- `npm run build`: Production bundle optimized successfully.
