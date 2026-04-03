# Specification: Agent-to-Agent (A2A) Interoperability

## Goal
Implement A2A (Agent-to-Agent) interoperability to support cross-framework handoffs (LangGraph, CrewAI, AutoGen) using a standardized A2A JSON-RPC protocol (`Jules_A2A_v1`).

## Requirements
1. **AgentGroup Entity**:
   - Add `AgentGroup` to the core data models (`src/lib/store/types.ts`).
   - Manage `AgentGroup` within the global Zustand store (`src/lib/store/app-store.ts`).
   - Support system-wide import, export, and backup operations for `AgentGroup` via `src/lib/data-management.ts`.

2. **Workflow Engine Update**:
   - Add an `agent_group` step type to the workflow engine (`src/lib/workflow-engine/types.ts`).
   - Implement execution logic for `agent_group` in `src/lib/workflow-engine/step-handlers.ts`.

3. **A2A JSON-RPC Protocol (Jules_A2A_v1)**:
   - Use JSON-RPC 2.0 standard for A2A communication.
   - Support `capabilities` method for capability discovery.
   - Support `handoff` method for cross-framework handoffs.

4. **Built-in `/normalize` Custom Skill**:
   - Implement a `/normalize` skill/utility to standardize message payloads from various frameworks to the `Jules_A2A_v1` protocol.

## Architecture
- `AgentGroup` entity in Zustand store handles the configuration of external agent frameworks.
- `executeAgentGroupStep` handles sending JSON-RPC 2.0 requests to the agent group's endpoint.
- `/normalize` utility transforms proprietary framework payloads into the `Jules_A2A_v1` standard format before dispatching.