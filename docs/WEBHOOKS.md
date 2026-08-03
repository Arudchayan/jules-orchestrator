# Webhooks Guide

Jules Orchestrator supports Slack, GitHub, and Linear webhook ingress.

## Endpoints

| Provider | Endpoint | Verification |
| --- | --- | --- |
| Slack | `/api/webhooks/slack` | Slack signing secret |
| GitHub | `/api/webhooks/github` | `x-hub-signature-256` |
| Linear | `/api/webhooks/linear` | Linear signature |

## Operating rules

1. Store provider signing secrets in integration configuration or provider consoles.
2. Keep integrations default-off in the shell until explicitly enabled with
   `NEXT_PUBLIC_FEATURES_ENABLED=integrations`.
3. Use the `jules-orchestrator` label/status for orchestrator-created sessions.
4. Keep native `jules` labels available for Jules-native provider flows.
5. Review `docs/WEBHOOK_IDEMPOTENCY.md` before changing replay behavior.

## Failure handling

- Invalid signatures return a provider-specific rejection and do not persist side effects.
- Accepted events persist `IntegrationEvent` rows when a matching integration exists.
- Without `USE_JULES_CREATE=true`, accepted ingress creates local stubs instead of remote Jules sessions.
