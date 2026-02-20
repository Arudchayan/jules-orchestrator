2024-05-23 — Unlock Workflow Logic Engines
Opportunity:
The visual workflow builder allowed users to add "Condition" and "Notification" steps, but the underlying execution engine (`src/lib/store.ts`) silently ignored them, executing steps linearly. This created a disconnect between the UI promise (smart workflows) and the reality (dumb scripts).

Learning:
The project had a sophisticated server-side `workflow-engine.ts` that was seemingly unused for client-side execution. The client-side logic in `store.ts` was a simple loop. By refactoring the client-side engine to support graph traversal and logic evaluation, we unlocked significant value without new UI work.

Prevention:
Always verify that "Visual" features are backed by execution logic. The presence of a UI component (like a "Condition" node) doesn't guarantee the backend supports it.
