# Security Policy

## Reporting a Vulnerability

The Jules Orchestrator project takes security seriously. If you discover a security vulnerability, please **do not** open a public issue.

Instead, report it privately using the **GitHub Security Advisory** feature under the repository's Security tab. We will acknowledge receipt within 48 hours and provide an estimated timeline for a fix.

## What to include

- A clear description of the vulnerability
- Steps to reproduce (proof of concept is helpful)
- Impact assessment
- Affected versions

## Scope

The following are in scope:
- The Jules Orchestrator web application (Next.js frontend + API routes)
- Prisma schema / database layer
- Authentication (Supabase / Google OAuth)
- Integration webhooks (GitHub, Vercel, Slack, Discord, etc.)

## Supported versions

| Version | Supported |
|---------|-----------|
| Latest (master) | ✅ |
| Older releases | ❌ |

## Security features

- **CSP** headers configured via `next.config.ts` (Next.js still requires some `unsafe-inline` / `unsafe-eval` allowances — treat CSP as defense-in-depth, not XSS-proof)
- **HSTS**, **X-Frame-Options**, **X-Content-Type-Options** configured
- **Feature flags** allow disabling sensitive functionality without code changes
- **Webhook secret verification** for inbound integrations
- **Rate limiting** on sensitive API routes (in-memory; use an edge/Redis limiter for multi-instance production)
- **API key encryption** at rest using `INTEGRATION_CONFIG_ENCRYPTION_KEY` (required when `NODE_ENV=production`)
- **Auth bypass guards** — `E2E_BYPASS_AUTH` is ignored in production unless `ALLOW_INSECURE_AUTH_BYPASS=true` (local Docker only); middleware additionally requires loopback for page bypass
- **Server Jules key stays server-side** — `JULES_API_KEY` is never injected into the browser; operators set a browser key via Settings (ADR-002)
