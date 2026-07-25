# Self-Host Guide

## Required services

- Node.js 20
- PostgreSQL for Prisma models
- A Supabase-compatible auth configuration, or local auth stubs for development

## Required environment

```bash
DATABASE_URL=postgres://...
DIRECT_URL=postgres://...
SKIP_ENV_VALIDATION=true
```

Optional production integrations:

```bash
JULES_API_KEY=...
USE_JULES_CREATE=true
INTEGRATION_CONFIG_ENCRYPTION_KEY=...
GITHUB_TOKEN=...
OPERATOR_DIGEST_ENABLED=true
OPERATOR_DIGEST_WEBHOOK_URL=https://...
```

## Startup

```bash
npm ci
npm run typecheck
npm run test:unit
npm run build
npm run start
```

## Operations

- Run `npm run sync:jules` from a trusted server environment to ingest Jules snapshots.
- Run `npm run telemetry:dq` after schema changes or fixture refreshes.
- Use `GET /api/backup` before changing integration/workflow metadata.
- Restore metadata with `POST /api/backup` using a previously exported payload.
