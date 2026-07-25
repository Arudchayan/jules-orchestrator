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

## Webhook and Key Handling

- Store provider secrets only in integration configuration or provider consoles.
- Rotate secrets after ownership changes or suspected exposure.
- Review `docs/THREAT_MODEL_M3.md` before adding new webhook providers.

## Escalation Checklist

- Capture the session ID, team, workflow/template name, and timestamp.
- Check audit events around the timestamp.
- Verify webhook provider delivery logs if automation was triggered externally.
- Pause or disable affected automation until the root cause is understood.
