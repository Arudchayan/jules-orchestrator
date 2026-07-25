# Spike: Jules label coexistence

## Question

Can native `jules` labels coexist with orchestrator-trigger labels?

## Decision

Yes. Native provider automations keep the `jules` label. Jules Orchestrator listens for
`jules-orchestrator` so teams can opt into orchestrator-created session stubs or server-side
Jules creation without intercepting native Jules workflows.

## Evidence

- `docs/OPERATOR_MANUAL.md` documents the label split.
- `docs/WEBHOOKS.md` repeats the operating rule.
- `src/modules/integrations/create-session-from-event.ts` implements the label gate.
