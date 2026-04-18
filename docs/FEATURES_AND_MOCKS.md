# Feature flags and demo data (removed)

## Removed synthetic / seed data

The following were removed from the codebase:

- **Presence avatars** — fake collaborator names; table column removed from sessions list.
- **Team switcher** — static “Pro” plan label; sidebar uses a single app title row.
- **Bundled JSON templates** — `default-templates.json` deleted; templates start empty (add or import in UI).
- **Hardcoded model catalog** — initial Zustand `models` list cleared; add models in UI or import.
## Placeholder IDs (not “demo UI”)

Integration webhooks may still create `Session` rows with temporary `julesSessionId` values until Jules creates a real session.

## Auth (not demo data)

Sign-in, sessions, and password recovery use **Supabase** (`src/lib/supabase/`, `src/middleware.ts`, `src/auth.ts`). See [`AGENTS.md`](../AGENTS.md) for local dev and E2E bypass behavior.

## Feature flags

Set **`NEXT_PUBLIC_FEATURES_DISABLED`** (comma-separated keys) to turn off more areas.

**Built-in defaults:** see `BUILTIN_DISABLED_FEATURES` in [`src/lib/feature-flags.ts`](../src/lib/feature-flags.ts) (currently empty; add keys there to ship with features off by default).

`NEXT_PUBLIC_FEATURES_ENABLED` subtracts keys from the effective disabled set (union of built-in + `FEATURES_DISABLED`).

After changing env vars, restart the Next.js server.

**Blocked API routes** return **403** with `{ "error": "feature_disabled", "feature": "<key>" }` (not 404). **Pages** still redirect to `/` when disabled.

Inbound integration webhooks under `/api/integrations/*/webhook` are never blocked by flags.

## Integrations: global rows (`userId` / `teamId` both null)

There are **no** Prisma seeds in this repo that create such rows. Integration rows with **both** `userId` and `teamId` null are included in **every** authenticated user’s list (`GET /api/integrations`) and are readable as “public” on `GET/PATCH /api/integrations/[id]`. Only insert them when a truly global integration is intended; keep secrets out of config or rely on `sanitizeConfig` for responses.

## Release: browser QA and flags

For each feature that remains **enabled**, smoke the main UI path in the browser (network + console clean enough for your bar). If a feature is not ready, add its key to **`BUILTIN_DISABLED_FEATURES`** (code) or **`NEXT_PUBLIC_FEATURES_DISABLED`** (env), restart, and verify sidebar, mobile nav, and command menu no longer link to it and direct navigation is blocked.

## Canonical data (client vs server)

- **Client (`localStorage` / Zustand):** workflows, templates, skills, runbooks, alerts, and related editor state—see [`src/lib/store.ts`](../src/lib/store.ts).
- **Server (PostgreSQL / Prisma):** users, teams, integrations, sessions, activity, webhooks, etc.—see `prisma/schema.prisma` and `src/app/api/**`.
