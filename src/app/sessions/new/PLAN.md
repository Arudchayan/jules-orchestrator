# Implementation Plan: Refactor New Session Page

## Phase 1: Preparation
1. Create `src/app/sessions/new/components/` directory.
2. Create `src/app/sessions/new/hooks/` directory.

## Phase 2: Logic Extraction (Hooks)
1. **Extract `useRateLimit`**:
    - Handle `cooldownExpired`, `initialTime`, `lastReset`, `isCooldownActive`.
    - Provide `onExpire` callback.
2. **Extract `useSessionForm`**:
    - Manage `prompt`, `title`, `sourceFilter`, `requireApproval`, `autoCreatePR`, `showErrors`.
    - Handle validation logic and return `validationErrors` and `isFormValid`.
3. **Extract `useSessionSources`**:
    - Manage `selectedSource`, `sourceFilter`.
    - Use `useInfiniteQuery` for sources and `useQuery` for source details.
4. **Extract `useSessionBranches`**:
    - Manage `branch`, `branchMode`, `newBranchName`.
    - Provide branch options and validation logic.
5. **Extract `useSessionCreation`**:
    - Use `useMutation` for creating sessions.

## Phase 3: Component Extraction
1. **Move `RateLimitCooldown`** to `src/app/sessions/new/components/RateLimitCooldown.tsx`.
2. **Extract `SessionHeader`** to `src/app/sessions/new/components/SessionHeader.tsx`.
3. **Extract `TaskDetails`** to `src/app/sessions/new/components/TaskDetails.tsx`.
4. **Extract `QuickStartTemplates`** to `src/app/sessions/new/components/QuickStartTemplates.tsx`.
5. **Extract `SourceSelection`** to `src/app/sessions/new/components/SourceSelection.tsx`.
6. **Extract `SourceDetails`** to `src/app/sessions/new/components/SourceDetails.tsx`.
7. **Extract `BranchSelection`** to `src/app/sessions/new/components/BranchSelection.tsx`.
8. **Extract `WorkflowSettings`** to `src/app/sessions/new/components/WorkflowSettings.tsx`.
9. **Extract `SubmitButton`** to `src/app/sessions/new/components/SubmitButton.tsx`.

## Phase 4: Refactor `page.tsx`
1. Re-assemble the page using the newly created hooks and components.
2. Ensure the main `NewSessionPage` component is simple and clean.

## Phase 5: Verification
1. Run `npm run lint`.
2. Run `npm run build`.
3. Fix any issues.

## Phase IV — Implementation Status
- **Status:** ✅ Completed
- **Date:** 2024-04-25
- **Implementation Summary:**
  Successfully completed all phases of the refactor plan. Re-assembled the page using newly created `SessionConfig` and `SessionForm` components.
- **Validation Summary:**
  Ran ESLint (`npm run lint`), passing `npm run test:all`, and `npm run build` with `SKIP_ENV_VALIDATION=true`. Verified page complexity is vastly reduced and passes the max-lines-per-function limit.
- **Performance Impact Summary:**
  Code separation helps avoid massive single-component re-renders.
- **Follow-up Tasks:** None.
