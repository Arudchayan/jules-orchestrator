# Specification: JulesOrchestrator Logic Refactoring

## Goal
Reduce the cyclomatic complexity of `runWorkflow` in `src/lib/store.ts` and `tick` in `src/lib/autopilot.ts` from 50+ to <= 10.

## Targeted Functions
1.  **`runWorkflow`** in `src/lib/store.ts` (Zustand store action)
2.  **`tick`** in `src/lib/autopilot.ts` (Zustand store action)

## Requirements
- Break down monolithic logic into small, decoupled helper functions.
- Move domain-specific logic to dedicated modules.
- Ensure all functions have a cyclomatic complexity of 10 or less.
- Maintain existing functionality and state management.
- Verify changes with `npm run lint` and `npm run build`.

## Refactoring Strategy

### 1. `runWorkflow` (src/lib/store.ts)
- Currently handles:
    - Initial setup (source/client validation).
    - Loop through steps.
    - Handling different step types (session, delay, notification, condition).
    - Navigation logic (next step, jump, linear fallback).
- Proposed Structure:
    - Extract step execution into a separate module/function.
    - Extract navigation logic into a separate function.
    - Use a strategy pattern or a simple dispatcher for step types.

### 2. `tick` (src/lib/autopilot.ts)
- Currently handles:
    - Polling running sessions.
    - Concurrency and source checks.
    - Repository analysis phase.
    - Task processing from queue.
    - Brainstorming new tasks.
- Proposed Structure:
    - Extract each phase into its own function.
    - Use clear state-checking guards to reduce nesting.
    - Move logic for analysis, brainstorming, and session polling to helper functions or a dedicated `autopilot-engine.ts`.

## Constraints
- Do not change the external API of the stores (exported hooks and types).
- Maintain type safety.
- Follow existing coding style.
