# Dogfood Week Report

## Status

Protocol-ready. Pending live dogfood because this environment does not include Jules/provider credentials or a deployed authenticated operator session.

## Code-complete surfaces

- Inbox triage, stale sync banner, bulk replies, claim/presence, SSE invalidation.
- Session detail actions: reply, approve, pause, resume, delete, export, copy markdown, PR deep links.
- Analytics: MTTU, unblock rate, failure mix, repo cohorts, PR merge lag when `GITHUB_TOKEN` exists, workflow health, webhook volume, quota forecast, prompt/fail insight cards, similar-failure search, sync lag SLO.
- Integrations: Slack/GitHub/Linear signed ingress and webhook idempotency matrix.
- Ops: `GET/POST /api/backup`, telemetry DQ, anomaly cron, sync load-test methodology.

## Dogfood protocol

Run for five working days with at least two operators.

1. Start each day from `/inbox`; do not open Jules web except for deep diffs.
2. Triage all NeedsYou and Failed sessions.
3. Record every fallback to Jules web with reason: deep diff, missing action, confusing copy, or provider error.
4. Trigger at least one Slack/GitHub/Linear ingress event in a credentialed environment.
5. Export `metrics.csv` and capture `/analytics` screenshots at day end.
6. Run `npm run telemetry:dq` after each sync.
7. Run `npm run telemetry:load-test -- --dry-run=false` only against a seeded non-production environment.

## Metrics template

| Metric | Target | Live result |
| --- | --- | --- |
| Jules-web fallbacks excluding deep diffs | 0/day | Pending live dogfood |
| NeedsYou p50 unblock | <20 minutes | Pending live dogfood |
| Sync lag SLO | <15 minutes | Pending live dogfood |
| Failed webhook deliveries | 0 unresolved | Pending live dogfood |
| DQ monitor failures | 0 unresolved | Pending live dogfood |

## Exit decision

Code side is complete for the Month 3 Ops GA evidence package. GA shipment still needs live dogfood credentials and the filled metrics table above.
