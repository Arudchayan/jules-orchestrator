# Spike: Jules pause/resume/delete

## Question

Can operators manage pause, resume, and delete without opening Jules web?

## Current evidence

- `src/lib/jules-api.ts` exposes pause, resume, and delete calls.
- `src/app/sessions/[id]/components/session-header.tsx` wires Pause, Resume, and Delete actions.
- Operators still use Jules web for deep diff review when needed.

## Decision

Keep the actions in-product and retain Jules web as a fallback for provider-side details until live dogfood confirms parity.
