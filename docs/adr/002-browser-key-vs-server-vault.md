# ADR 002: Browser key for personal UI, server vault for automation

## Status

Accepted

## Context

The product supports personal Jules UI workflows today and is adding automation-oriented module boundaries. Personal UI usage can rely on a browser-held Jules API key, while unattended automation needs server-side execution that does not depend on a user's active browser session.

Using one credential model for both flows would either overexpose automation secrets to the browser or make personal experimentation unnecessarily heavy.

## Decision

Use a browser-held Jules API key for personal interactive UI flows.

Use a server-side secret vault for automation, scheduled work, webhook handling, and any unattended runner path.

## Consequences

- Personal UI features can continue to use the existing browser key path while the strangler modules are introduced.
- Automation APIs must not require browser-local key material.
- Server-side automation work should integrate with vault-backed credential lookup before executing Jules operations.
- The boundary keeps personal control simple while giving automation a path to auditability, revocation, and team ownership.
