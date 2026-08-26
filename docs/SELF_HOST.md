# Self-Host Guide

## Required services

- Node.js 20+
- PostgreSQL for Prisma models
- A Supabase-compatible auth configuration (required for production; local auth bypass is for development only)

## Required environment

```bash
DATABASE_URL=postgres://...
DIRECT_URL=postgres://...
NEXT_PUBLIC_SUPABASE_URL=https://...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
INTEGRATION_CONFIG_ENCRYPTION_KEY=...   # openssl rand -base64 32
```

Optional production integrations:

```bash
JULES_API_KEY=...
USE_JULES_CREATE=true
GITHUB_TOKEN=...
OPERATOR_DIGEST_ENABLED=true
OPERATOR_DIGEST_WEBHOOK_URL=https://...
```

## Do not enable on production hosts

```bash
# LOCAL / Docker Compose only — ignored in production unless ALLOW_INSECURE_AUTH_BYPASS=true
E2E_BYPASS_AUTH=true
ALLOW_INSECURE_AUTH_BYPASS=true
```

Never set either variable on a publicly reachable deployment. Prefer real Supabase (or compatible) auth.

## Startup

```bash
npm ci
npm run typecheck
npm run test:unit
npm run build
npm run start
```

Or build with the root `Dockerfile` and supply production env vars at runtime (no auth bypass flags).

## Local Docker Compose

```bash
npm run setup
docker compose up
```

Compose is for local development only (auth bypass + local Postgres on port 5433).

## Operations

- Run `npm run sync:jules` from a trusted server environment to ingest Jules snapshots.
- Run `npm run telemetry:dq` after schema changes or fixture refreshes.
- Use `GET /api/backup` before changing integration/workflow metadata.
- Restore metadata with `POST /api/backup` using a previously exported payload.
- Rotate secrets per [`docs/SECRET_ROTATION.md`](SECRET_ROTATION.md).
