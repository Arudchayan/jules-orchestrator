# Operator Manual

This is a starter runbook for operators using Jules Fleet.

## Daily Surfaces

- Inbox: `/inbox` for triage, bulk replies, and session status.
- Audit: `/audit` for recent ActivityLog and OperatorEvent records.
- Team settings: `/settings/team` for team creation and membership role visibility.
- Setup: `/setup` for initial Jules API key configuration.
- Integrations and webhooks: `/integrations` for provider connections and webhook-backed ingress.
- Automation templates: `/automation/templates` for starter workflow ideas.

## Basic Operating Flow

1. Confirm setup is healthy at `/setup` or `/settings`.
2. Open `/inbox` and review sessions needing operator input first.
3. Claim or act on sessions through the available inbox controls and APIs.
4. Check `/audit` when validating who performed a recent operation.
5. Use `/automation/templates` as starting points for repeatable workflows.
6. When a run status is `paused`, open `/automation/runs/[id]` and use **Approve & continue** (or Reject) before the chain proceeds.

Automated receipt (no SSO): with Postgres available and `DATABASE_URL` set,

```bash
npm run test:e2e:approval
```

## Webhook and Key Handling

- Store provider secrets only in integration configuration or provider consoles.
- Rotate secrets after ownership changes or suspected exposure.
- Use `docs/SECRET_ROTATION.md` for Slack, GitHub, Linear, and Jules server key rotation.
- Review `docs/THREAT_MODEL_M3.md` before adding new webhook providers.
- Use `docs/WEBHOOKS.md` and `docs/WEBHOOK_IDEMPOTENCY.md` for provider setup and replay behavior.
- Use `docs/SELF_HOST.md` for server startup, backup/restore, and telemetry scripts.

## Feature Flags

Integrations remain default-off in the product shell. Enable them explicitly when operating M2 integrations:

```bash
NEXT_PUBLIC_FEATURES_ENABLED=integrations
```

Real server-side Jules creation is also opt-in:

```bash
USE_JULES_CREATE=true
JULES_API_KEY=...
```

Without `USE_JULES_CREATE=true`, webhook handlers still persist `IntegrationEvent` rows and create local session stubs for accepted Slack, GitHub, and Linear events.

## Integration Labels

- GitHub native Jules flows can keep using the `jules` label.
- Jules Orchestrator listens for `jules-orchestrator` and treats it as the command to create a session stub or server-created Jules session.
- Linear issues use the same `jules-orchestrator` label, or a Jules-named status, to queue a session stub.

## Weekly Digest

Operators can opt into the weekly digest from `/settings` → Ops. Server sends require:

```bash
OPERATOR_DIGEST_ENABLED=true
OPERATOR_DIGEST_WEBHOOK_URL=https://...
node scripts/send-operator-digest.mjs
```

## Quality Gates

- `npm run inventory:knip` is the dead-code/dependency audit entry point.
- Current retained knip residuals are operational scripts (`scripts/lab-unblock-p50.mjs`,
  `scripts/measure-poll-bytes.mjs`, `scripts/run-scheduled-jobs.mjs`,
  `scripts/send-operator-digest.mjs`) plus test-only `src/modules/telemetry/delta-sync.ts`.
- CI runs honesty, boundary, lint, typecheck, unit, benchmark, build, and perf snapshot gates.
- Dependabot is configured under `.github/dependabot.yml`; keep CI green before accepting updates.

## Production Smoke: CSP + Ping

`next.config.ts` intentionally retains `script-src 'self' 'unsafe-inline'`
(Next.js needs inline scripts to hydrate). After each prod deploy, confirm the
headers and the health endpoint from outside the cluster:

```bash
# CSP present (expect default-src 'self'; script-src 'self' 'unsafe-inline')
curl -sI https://<host>/ | grep -i content-security-policy

# Liveness + dependencies: 200 when healthy, 503 when degraded
curl -s https://<host>/api/ping
# {"ok":true,"buildSha":"<sha>","db":{"status":"up","latencyMs":3},
#  "jules":{"status":"reachable|skipped","latencyMs":12},"timestamp":...}
```

- `db.status` is `up`/`down` (timed `SELECT 1` in `latencyMs`) or
  `unconfigured` when `DATABASE_URL` is unset.
- `jules.status` is `reachable`/`unreachable`, or `skipped` when no
  `JULES_API_KEY` is configured (cached ~60s so ping storms don't hammer the API).
- Any `down`/`unreachable` flips `ok` to `false` with HTTP 503 — page on that.

## Escalation Checklist

- Capture the session ID, team, workflow/template name, and timestamp.
- Check audit events around the timestamp.
- Verify webhook provider delivery logs if automation was triggered externally.
- Pause or disable affected automation until the root cause is understood.
