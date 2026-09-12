# Jules Orchestrator

![CI](https://github.com/Arudchayan/jules-orchestrator/actions/workflows/ci.yml/badge.svg)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Tests](https://img.shields.io/github/actions/workflow/status/Arudchayan/jules-orchestrator/ci.yml?label=tests&branch=master)](https://github.com/Arudchayan/jules-orchestrator/actions/workflows/ci.yml)

Jules Orchestrator is a self-hosted fleet command center for [Jules AI](https://jules.google.com) coding sessions. Month 1 focuses on a triage console: connect a Jules API key, inspect the session fleet, spot sessions waiting on feedback, and start new sessions from one place.

The longer-term fleet command center plan lives in [`docs/ROADMAP_3_MONTH_FLEET_COMMAND_CENTER.md`](docs/ROADMAP_3_MONTH_FLEET_COMMAND_CENTER.md). Workflow and integration surfaces remain feature-flagged off by default until the M2/M3 roadmap work makes them production-ready.

## Features

- **Session triage** — browse, filter, group, and track Jules AI coding sessions
- **Feedback inbox cues** — surface sessions waiting for user feedback and message them in bulk
- **Session launch** — create new Jules sessions after configuring a local Jules API key
- **Local backup** — export and import local workflows and preferences
- **Command Palette** — global keyboard-driven navigation (`Ctrl+K`)
- **Feature Flags** — keep unfinished workflow and integration surfaces disabled by default

## Prerequisites

- **Node.js** 20+ (see `engines` in `package.json`; CI and Docker use Node 20)
- **PostgreSQL** database — [Supabase](https://supabase.com) is the recommended host (free tier works)
- **Google OAuth** (optional for local auth-bypass development) — required for real Supabase login; [Google Console](https://console.developers.google.com) → Credentials → OAuth 2.0 Client ID

## Quick Start

### Option A — Docker Compose (fastest local stack)

```bash
git clone https://github.com/Arudchayan/jules-orchestrator.git
cd jules-orchestrator
npm run setup          # writes .env with INTEGRATION_CONFIG_ENCRYPTION_KEY
docker compose up      # Postgres + app on http://localhost:3000
```

The Compose file is **local development only** — it enables auth bypass. See [`docs/SELF_HOST.md`](docs/SELF_HOST.md) for production self-hosting.

### Option B — Local Node

### 1. Clone

```bash
git clone https://github.com/Arudchayan/jules-orchestrator.git
cd jules-orchestrator
```

### 2. Install dependencies

```bash
npm install
# or: npm run setup   # also ensures INTEGRATION_CONFIG_ENCRYPTION_KEY in .env
```

### 3. Configure environment

```bash
cp .env.example .env
# or: npm run setup
```

Edit `.env` and fill in the required values. At minimum you need:

| Variable | How to get it |
|----------|--------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon/public key |
| `DATABASE_URL` | Supabase → Project Settings → Database → Connection string (Transaction mode pooler) |
| `INTEGRATION_CONFIG_ENCRYPTION_KEY` | Run `openssl rand -base64 32` or `npm run setup` |

For local development with auth bypass, only `INTEGRATION_CONFIG_ENCRYPTION_KEY` is needed (`E2E_BYPASS_AUTH=true`).
See [`.env.example`](.env.example) for the full list of optional integration variables.

### 4. Set up the database

```bash
npx prisma db push
```

### 5. Start the dev server

```bash
# Local development — bypasses Google OAuth (no credentials needed)
E2E_BYPASS_AUTH=true npm run dev

# With real Google OAuth
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Security:** `E2E_BYPASS_AUTH` is ignored when `NODE_ENV=production` unless `ALLOW_INSECURE_AUTH_BYPASS=true` (Compose local stack only). Never set either flag on a public deployment.
## Environment Variables

Copy `.env.example` to `.env`. The full reference is in that file with comments. Required vars:

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key (safe for client-side) |
| `DATABASE_URL` | PostgreSQL connection string (pooler URL for Supabase) |
| `DIRECT_URL` | Optional PostgreSQL direct connection (non-pooled, for migrations) |
| `INTEGRATION_CONFIG_ENCRYPTION_KEY` | Encrypts stored integration credentials at rest (**required in production**) |

All other variables in `.env.example` are optional and only required for their respective integrations (GitHub, Slack, Linear, etc.).

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | [Next.js 16](https://nextjs.org) App Router |
| Database | PostgreSQL via [Prisma](https://prisma.io) |
| Auth | [Supabase Auth](https://supabase.com/auth) (email/password + Google OAuth) |
| Styling | [Tailwind CSS 4](https://tailwindcss.com) |
| UI Components | [Radix UI](https://radix-ui.com) + [shadcn/ui](https://ui.shadcn.com) |
| Client State | [Zustand](https://zustand-demo.pmnd.rs) + `localStorage` |
| Flow Editor | [React Flow (@xyflow)](https://reactflow.dev) |
| Unit Tests | [Vitest](https://vitest.dev) + [Testing Library](https://testing-library.com) |
| E2E Tests | [Playwright](https://playwright.dev) |

## Development Commands

| Task | Command |
|------|---------|
| Dev server (no OAuth) | `E2E_BYPASS_AUTH=true npm run dev` |
| Dev server (with OAuth) | `npm run dev` |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Unit tests | `npm run test:unit` |
| All checks (honesty + boundaries + lint + types + unit + bench + build) | `npm run test:all` |
| E2E tests | `npm run test:e2e` |
| DB schema push | `npx prisma db push` |
| Generate Prisma client | `npx prisma generate` |
| Dead files / unused deps | `npm run inventory:knip` |
| Lines of code inventory | `npm run inventory:loc` |

> E2E tests target port **3100** by default (`playwright.config.ts`). Override with `PW_PORT` or `PW_BASE_URL`.

## Deployment

### Vercel (recommended)

1. Fork this repo and import it in [Vercel](https://vercel.com)
2. Set all environment variables from `.env.example` in Project → Settings → Environment Variables
3. **`DATABASE_URL` is required at build time** — set it before the first deploy
4. Deploy

For Supabase databases: use the **Transaction mode pooler** URL as `DATABASE_URL` and the **direct connection** URL as `DIRECT_URL`.

### Self-hosted

See [`docs/SELF_HOST.md`](docs/SELF_HOST.md) for the operator checklist.

```bash
DATABASE_URL="your-db-url" npm run build
npm start
```

Set `AUTH_TRUST_HOST=true` when running behind a reverse proxy (nginx, Caddy, etc.).
Do **not** set `E2E_BYPASS_AUTH` or `ALLOW_INSECURE_AUTH_BYPASS` on production hosts.

Docker image builds are supported via the root `Dockerfile`; use Compose only for local development.
### Health check

`GET /api/ping` returns `{ "ok": true, "buildSha": "<sha>", "db": { "status": "up" | "down" | "unconfigured", "latencyMs": 3 }, "jules": { "status": "reachable" | "unreachable" | "skipped", "latencyMs": 12 } }` with HTTP 503 when degraded — useful for deploy validation.

## Feature Flags

Opt features in/out without code changes:

```bash
# Disable specific features (hidden from nav + APIs return 403)
NEXT_PUBLIC_FEATURES_DISABLED=workflows,integrations

# Re-enable a built-in disabled feature
NEXT_PUBLIC_FEATURES_ENABLED=workflows
```

See `src/lib/feature-flags.ts` for the built-in disabled set and full documentation.

## Architecture

Decision records live in [`docs/adr/`](docs/adr/). Start with:

- [ADR-001](docs/adr/001-prisma-sole-workflow-engine.md) — Prisma as the sole workflow engine
- [ADR-002](docs/adr/002-browser-key-vs-server-vault.md) — browser Jules key vs server vault
- [ADR-003](docs/adr/003-jules-bridge-sole-vendor-coupled-module.md) — Jules bridge boundary

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for project architecture notes, setup, gotchas, and pull request guidelines.
Please also follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Support

See [SUPPORT.md](SUPPORT.md) for where to ask questions and report issues.

## Security

Report vulnerabilities privately — see [SECURITY.md](SECURITY.md).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
Third-party notices: [NOTICE](NOTICE).
