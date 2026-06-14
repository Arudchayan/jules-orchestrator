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

- **CSP** headers enforced via `next.config.ts`
- **HSTS**, **X-Frame-Options**, **X-Content-Type-Options** configured
- **Feature flags** allow disabling sensitive functionality without code changes
- **Webhook secret verification** for inbound integrations
- **Rate limiting** on API routes
- **API key encryption** at rest using `INTEGRATION_CONFIG_ENCRYPTION_KEY`
