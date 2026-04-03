# Refactoring Plan: A2A Interoperability

## Step 1: Core Data Models & Store
1. *Add `AgentGroup` type to `src/lib/store/types.ts`.*
   - Fields: `id`, `name`, `description`, `framework` ("LangGraph", "CrewAI", "AutoGen", "Custom"), `capabilities`, `endpoint`, `createdAt`, `updatedAt`.
2. *Update Zustand store in `src/lib/store/app-store.ts`.*
   - Add `agentGroups` state array and corresponding actions (`setAgentGroups`, `addAgentGroup`, `updateAgentGroup`, `removeAgentGroup`).
   - Add `agentGroups` to `partialize` for persistence.

## Step 2: Data Management Integration
1. *Update `src/lib/data-management/types.ts`.*
   - Add `AgentGroupExportData` type.
   - Add `agentGroups` to `BackupData`.
2. *Create `src/lib/data-management/agent-groups.ts`.*
   - Implement `exportAgentGroup`, `importAgentGroup`, `duplicateAgentGroup`.
3. *Update `src/lib/data-management/backup.ts` and `src/lib/data-management.ts`.*
   - Include `agentGroups` in system-wide backup and restore logic.
   - Export new functions in index.

## Step 3: A2A Protocol & Normalization
1. *Create `src/lib/workflow-engine/a2a-protocol.ts`.*
   - Define JSON-RPC 2.0 request/response interfaces.
   - Implement the built-in `/normalize` logic to standardize framework-specific payloads to `Jules_A2A_v1`.

## Step 4: Workflow Engine Integration
1. *Update `src/lib/workflow-engine/types.ts` and `src/lib/store/types.ts`.*
   - Add `agent_group` to `WorkflowStep["type"]`.
   - Add `agentGroupId`, `method`, `params` to `StepConfig`.
2. *Implement `executeAgentGroupStep` in `src/lib/workflow-engine/step-handlers.ts`.*
   - Fetch the target `AgentGroup` from store.
   - Normalize the payload using `/normalize`.
   - Dispatch the JSON-RPC request to the agent group's endpoint.
   - Support capability discovery and handoffs.
3. *Update `src/lib/workflow-engine/step-runner.ts`.*
   - Route `agent_group` steps to `executeAgentGroupStep`.

## Step 5: Pre-commit & Verification
1. *Complete pre commit steps.*
   - Ensure proper testing, verifications, reviews, and reflections are done.

## Step 6: Submit
1. *Submit the change.*
   - Once all tests pass, I will submit the change with a descriptive commit message.