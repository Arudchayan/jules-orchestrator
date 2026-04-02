# Refactoring Plan: Reduce Cyclomatic Complexity

## Step 1: Refactor `src/lib/autopilot.ts` (`tick` function)
1.  **Extract `pollRunningSessions`**: Extracts logic for checking session status and updating history.
2.  **Extract `handleAnalysisPhase`**: Logic for repository analysis and summary.
3.  **Extract `processNextTask`**: Handling task execution from the queue.
4.  **Extract `brainstormTasks`**: Logic for task generation using Gemini.
5.  **Simplify `tick`**: Re-implement `tick` as a high-level orchestrator calling the extracted functions.

## Step 2: Refactor `src/lib/store.ts` (`runWorkflow` function)
1.  **Extract `executeStep`**: A dispatcher for different workflow step types.
2.  **Extract `determineNextStep`**: Logic for navigating through the workflow graph.
3.  **Simplify `runWorkflow`**: Use the extracted helpers to manage the execution loop.
4.  **Consider `src/lib/workflow-engine.ts`**: If the extracted logic is large, move it to this existing file.

## Step 3: Verification
1.  Run `npm run lint` to check for style or complexity issues.
2.  Run `npm run build` to ensure no breaking changes in types or logic.
3.  Manually inspect the code to confirm cyclomatic complexity is reduced.

## Proposed File Changes
- **`src/lib/autopilot-engine.ts`** (New): Domain logic for autopilot tasks.
- **`src/lib/workflow-engine.ts`** (Updated): Domain logic for workflow execution.
- **`src/lib/autopilot.ts`**: High-level store actions.
- **`src/lib/store.ts`**: High-level store actions.
