# Webhook Idempotency Matrix

| Provider | Id source | Replay window | Duplicate action |
| --- | --- | --- | --- |
| Slack | `x-slack-request-timestamp` plus body hash | 5 minutes | Acknowledge and skip duplicate side effects |
| GitHub | `x-github-delivery` | 24 hours | Drop duplicate delivery |
| Linear | `linear-delivery` | 24 hours | Drop duplicate delivery |

The source of truth in code is `WEBHOOK_IDEMPOTENCY_MATRIX` in
`src/modules/integrations/webhook-idempotency.ts`, covered by
`src/modules/integrations/webhook-idempotency.test.ts`.
