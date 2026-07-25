# M2 Exit Evidence

## Unblock p50 methodology

Target: p50 operator unblock time below 20 seconds in a controlled lab protocol.

Run:

```bash
node scripts/lab-unblock-p50.mjs
```

Protocol simulated by the script:

1. Open `/inbox`.
2. Identify the first NeedsYou card.
3. Open the session or reply affordance.
4. Submit the unblock reply.

Default fixture output uses 11 samples and currently reports p50 below the `UNBLOCK_P50_TARGET_MS=20000` target. Override sample count or target with `UNBLOCK_LAB_SAMPLES` and `UNBLOCK_P50_TARGET_MS`.

## Slack -> Jules -> PR demo script

Required environment:

- `NEXT_PUBLIC_APP_URL=https://<host>`
- `SLACK_SIGNING_SECRET=<secret>` for live Slack signature verification.
- `USE_JULES_CREATE=true` to create live Jules sessions instead of local stubs.
- Either `JULES_API_KEY=<server key>` or a per-user key stored through:

```bash
curl -X PUT "$NEXT_PUBLIC_APP_URL/api/settings/jules-key" \
  -H "Content-Type: application/json" \
  -b "<authenticated cookies>" \
  --data '{"apiKey":"<jules-api-key>"}'
```

Live Slack app mention flow:

1. Configure Slack event subscriptions to POST to:
   `https://<host>/api/webhooks/slack`
2. Mention the app with a repo-scoped request.
3. The Slack route verifies the signature, persists an integration event, calls session creation, and returns an inbox deep link.
4. Open `/inbox`, claim the card, and follow the Jules PR link from the completed card/detail page.

Credential-free local curl shape for the same route:

```bash
BODY='{"type":"event_callback","event":{"type":"app_mention","text":"fix flaky checkout tests","channel":"C123","user":"U123"}}'
TS=$(date +%s)
SIG="v0=<computed hmac sha256 over v0:$TS:$BODY with SLACK_SIGNING_SECRET>"
curl -i -X POST "http://localhost:3000/api/webhooks/slack" \
  -H "Content-Type: application/json" \
  -H "X-Slack-Request-Timestamp: $TS" \
  -H "X-Slack-Signature: $SIG" \
  --data "$BODY"
```

Without live credentials, use signed fixture tests as the proof harness and verify the route rejects invalid signatures.

## Durable run history

`/automation/runs` reads Prisma `WorkflowRun` records, displays workflow/status/trigger timestamps, step execution summaries, captured errors, and Jules/PR links. `/automation/runs/[id]` shows per-run step output/error detail. Runs are created through `POST /api/automation/workflows/[id]/runs`, which now dispatches `executeWorkflowRun` against the existing durable run so `StepExecution` rows are created/updated; retry dispatches the same durable executor. Local Zustand run execution is not used.

## Polling -40% evidence

`docs/POLL_BYTES_M2.md` records the M2 before/after methodology:

- Before: 12,000,000 bytes per interval.
- After: 2,860,000 bytes per interval.
- Reduction: 76.2%, clearing the -40% target.

## Checklist G-K

`docs/ROADMAP_COVERAGE_CHECKLIST.md` marks G, H, I, J, and K done for M2 exit after this pass. Key evidence: session ops heroes/chat actions, executable durable automation runs with step history, signed webhooks, snapshot/SSE polling, and triage/failure/stuck intelligence. Fresh verification on this branch: `npm run typecheck` exited 0 and `npm run test:unit` reported 109 passed files / 473 passed tests.
