# Secret rotation

Use this runbook after ownership changes, suspected exposure, or provider token expiry.

## Shared steps

1. Disable the affected integration in `/integrations`.
2. Rotate the provider-side secret or token.
3. Update the integration configuration with the new secret.
4. Use **Test connection** from the connect dialog or integration card.
5. Re-enable the integration and verify the next signed webhook delivery.

## Slack

- Rotate the app signing secret in Slack app credentials.
- Rotate `SLACK_BOT_TOKEN` if thread replies or slash command responses use bot API actions.
- Confirm incoming requests include `X-Slack-Request-Timestamp` and `X-Slack-Signature`; Jules Orchestrator rejects stale or replayed deliveries.

## GitHub

- Rotate the webhook secret for the repository or organization webhook.
- Keep the native `jules` label for Jules-owned flows.
- Use the `jules-orchestrator` label for this app. Applying that label to an issue or pull request creates a Jules Orchestrator session stub, or a real Jules session when `USE_JULES_CREATE=true` and `JULES_API_KEY` is configured server-side.
- Confirm deliveries include `X-GitHub-Delivery`; replayed delivery IDs are rejected.

## Linear

- Rotate the Linear webhook signing secret and `LINEAR_API_KEY` if comments are enabled.
- Applying the `jules-orchestrator` label, or moving an issue to a Jules-named status, creates a session stub.
- When `LINEAR_API_KEY` is configured, Jules Orchestrator posts a comment back to the Linear issue with the inbox link.

## Jules server automation key

Server-side unattended creation follows ADR-002. Until a full vault is installed, set `JULES_API_KEY` only in the server environment and enable real creation with:

```bash
USE_JULES_CREATE=true
```

Without that flag, webhook handlers persist `IntegrationEvent` rows and create local session stubs for operator review.
