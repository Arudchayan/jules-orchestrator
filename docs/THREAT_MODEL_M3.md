# Month 3 Threat Model: Webhooks and Keys

## Scope

This model covers webhook ingress, integration secrets, Jules API keys, and operator audit data introduced or expanded during the Month 3 foundations.

## Assets

- Jules API keys stored in the browser or submitted during setup.
- Webhook signing secrets and integration configuration secrets.
- Workflow trigger payloads, session prompts, repository names, and PR URLs.
- Team membership and audit records that identify operators and actions.

## Trust Boundaries

- Public webhook endpoints receive untrusted internet traffic.
- Browser-local storage holds user-scoped client preferences and keys.
- Prisma-backed APIs require an authenticated app session before team, audit, or claim writes.
- Third-party integrations may send malformed, replayed, or oversized payloads.

## Primary Risks

| Risk | Impact | Current / Required Control |
| --- | --- | --- |
| Forged webhook event | Unauthorized workflow/session creation | Verify provider signatures before processing and reject missing/invalid signatures. |
| Replay attack | Duplicate automation runs or stale incident handling | Store delivery IDs where providers supply them; keep short replay windows for timestamped signatures. |
| Secret leakage in logs/UI | Credential compromise | Redact known secret fields before logging or returning integration config. |
| Cross-user team access | Data exposure or unauthorized member changes | Scope team reads to memberships; require `admin` role for member writes. |
| Viewer role mutation | Read-only users changing team workflows/integrations | Team write filters include only `admin` and `operator`; viewers retain read-only list/detail access. |
| Per-user Jules server key exposure | Credential compromise or wrong-user automation | Store per-user Jules keys encrypted in `UserJulesKey`; never return key material from `/api/settings/jules-key`; webhook session creation resolves the integration owner's key before env fallback. |
| Operator action repudiation | Weak auditability | Write `OperatorEvent` records for claim/action foundations and keep ActivityLog visible in audit. |
| Oversized payload DoS | API latency and storage pressure | Apply body-size limits at the platform edge and validate parsed payload shape. |

## Operational Notes

- Rotate webhook secrets after suspected exposure and when changing provider ownership.
- Prefer short-lived provider tokens where available.
- Do not paste Jules API keys into prompts, workflow descriptions, comments, or audit notes.
- Treat exported workflow documents as configuration: review before import and avoid embedding secrets in step config.

## Follow-ups

- Add delivery-id replay protection for each webhook provider.
- Add team-scoped audit filtering when Spaces and repo filters become durable.
- Document secret rotation runbooks per provider in the operator manual.
