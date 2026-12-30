# Jules Orchestrator

[![Status: Sunset](https://img.shields.io/badge/status-sunset-orange)](#project-status)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/github/actions/workflow/status/Arudchayan/jules-orchestrator/ci.yml?label=tests&branch=master)](https://github.com/Arudchayan/jules-orchestrator/actions/workflows/ci.yml)

> **Project status: sunset / unmaintained.** Jules AI has been deprecated and discontinued, so the hosted service this project was built around is no longer available. This repository is published as an open-source historical reference under the MIT license. It is not actively maintained, and the Jules-dependent features cannot work without a live Jules API.

## Project status

### Why this was built

Jules Orchestrator was built as a self-hosted **fleet command center for Jules AI coding sessions** — a single operator console for working with many asynchronous coding-agent sessions at once. Instead of keeping several browser tabs open to check which sessions were running, blocked, waiting for approval, or waiting on feedback, one dashboard brought the whole fleet together.

The initial goal was a focused triage console:

- connect a Jules API key (in the browser or a server-side encrypted vault)
- browse, filter, group, and inspect the session fleet
- surface sessions waiting for user feedback and send follow-ups
- launch new Jules sessions with repository context from one place
- keep operator preferences and workflows backed up locally

Later iterations of the codebase added workflow automation (approval gates, dry runs, retries), inbox views, integration webhooks and notifications (GitHub, Slack, Linear, Teams), analytics/telemetry, and backup/restore. Some of those surfaces were still being hardened and should be treated as part of the historical codebase rather than as maintained product promises.

### Why it was useful

The value was consolidation and triage: one place to see what the coding-agent fleet was doing, which sessions needed a human decision, and what to do next. It turned a wall of asynchronous agent sessions into a prioritized inbox, and it kept authentication, encrypted integration credentials, workflow state, and operational tooling self-hosted on top of PostgreSQL/Supabase.

It also left behind reusable implementation patterns: a Next.js 16 App Router app with Prisma, Supabase auth, a Prisma-backed workflow engine with approvals and retries, hardened SSRF-safe outbound request handling, encrypted credential storage, webhook verification, and a unit/benchmark test suite.

### Why it was sunset

Jules AI was deprecated and discontinued, and this project's core loop depended on the Jules API. Without that service, the session triage, feedback inbox, and session launch flows no longer have anything to connect to. Maintaining a vendor-specific control plane for a retired service did not make sense, so the code is shared as-is for reference, forking, or porting to another coding-agent API.

**What this means for you**

- The code and tests are available to read, fork, and reuse under the MIT license.
- Jules-specific integrations (API calls, session sync, `jules.google.com` links) will not function.
- The repository is provided "as is", without active maintenance, support, or security updates.
- If you want to reuse it, the cleanest path is usually to replace the Jules bridge module (`src/modules/jules-bridge`) and the Jules-specific sync/telemetry surfaces with another agent API.

### Historical feature set

- **Session triage** — browse, filter, group, and track Jules AI coding sessions
- **Feedback inbox cues** — surface sessions waiting for user feedback and message them in bulk
- **Session launch** — create new Jules sessions after configuring a local Jules API key
- **Local backup** — export and import local workflows and preferences
- **Command Palette** — global keyboard-driven navigation (`Ctrl+K`)
- **Workflow automation** — approval-gated workflows, dry runs, retries, and run history
- **Integrations** — GitHub, Slack, Linear, and Teams surfaces, with webhook verification and encrypted credentials

The longer-term fleet command center plan, kept for historical context, lives in [`docs/ROADMAP_3_MONTH_FLEET_COMMAND_CENTER.md`](docs/ROADMAP_3_MONTH_FLEET_COMMAND_CENTER.md).

## Prerequisites

- **Node.js** 24.15+ (see `engines` in `package.json`; CI and Docker use Node 24)
- **PostgreSQL** database — [Supabase](https://supabase.com) is the recommended host (free tier works)
- **Google OAuth** (optional for local auth-bypass development) — required for real Supabase login; [Google Console](https://console.developers.google.com) → Credentials → OAuth 2.0 Client ID

## Historical setup guide

> The instructions below are preserved for reference and archival exploration. They assume a working Jules API and are not actively maintained.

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
| `DIRECT_URL` | PostgreSQL direct connection (non-pooled, required for Prisma migrations) |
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
