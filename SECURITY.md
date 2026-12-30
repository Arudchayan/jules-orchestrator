# Security Policy

> **Sunset notice:** Jules Orchestrator is no longer actively maintained because Jules AI was discontinued. There is no guaranteed security maintenance or response SLA. The code is published as-is for historical reference and reuse under the MIT license.

## Reporting a Vulnerability

If you discover a security vulnerability in the published code, please **do not** open a public issue.

Instead, report it privately using the **GitHub Security Advisory** feature under the repository's Security tab. Reports are reviewed on a best-effort basis; because the project is sunset, fixes cannot be guaranteed.

## What to include

- A clear description of the vulnerability
- Steps to reproduce (proof of concept is helpful)
- Impact assessment
- Affected versions or commit

## Scope

The following historical surfaces are in scope for best-effort review:

- The Jules Orchestrator web application (Next.js frontend + API routes)
- Prisma schema / database layer
- Authentication (Supabase / Google OAuth)
- Integration webhooks (GitHub, Slack, Linear)

## Supported versions

| Version | Supported |
|---------|-----------|
| Latest (`master`) | Best effort only — no active maintenance |
| Older releases | ❌ |

## Historical security features

- **CSP** headers configured via `next.config.ts` (Next.js still requires `script-src 'self' 'unsafe-inline'` - treat CSP as defense-in-depth, not XSS-proof)
- **HSTS**, **X-Frame-Options**, **X-Content-Type-Options** configured
- **Webhook secret verification** for inbound integrations
- **Rate limiting** on sensitive API routes (in-memory; use an edge/Redis limiter for multi-instance production)
- **API key encryption** at rest using `INTEGRATION_CONFIG_ENCRYPTION_KEY` (required when `NODE_ENV=production`)
- **Auth bypass guards** — `E2E_BYPASS_AUTH` is ignored in production unless `ALLOW_INSECURE_AUTH_BYPASS=true` (local Docker only); middleware additionally requires loopback for page bypass
- **Server Jules key stays server-side** — `JULES_API_KEY` is never injected into the browser; operators set a browser key via Settings (ADR-002)
- **SSRF protection** — outbound webhook fetches validate DNS/IP resolution and cap response size/time
- **Refreshed Supabase cookies** are propagated through middleware responses
