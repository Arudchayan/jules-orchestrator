# ADR 001: Prisma is the sole workflow engine runner

## Status

Accepted

## Context

The application is moving toward strangler-style module boundaries while preserving the current operational model. Workflow execution previously had competing paths: persisted Prisma-backed execution state and client-side Zustand `execute-run-workflow` behavior.

Two active runners would make automation behavior difficult to reason about, especially as server-side orchestration, retries, audits, and team ownership are introduced.

## Decision

Prisma-backed workflow execution is the sole workflow engine runner.

The Zustand `execute-run-workflow` path is deprecated and should not receive new behavior. UI state may still reflect workflow status, but workflow execution authority belongs to the persisted server-side engine.

## Consequences

- Future automation APIs should read and mutate workflow run state through Prisma-backed services.
- New modules should treat client-side workflow execution as legacy compatibility only.
- Deprecating the Zustand execution path reduces split-brain behavior between browser state and server state.
- Migration work can proceed incrementally through module boundaries without rewriting existing UI state management immediately.
