# Jules Orchestrator

A self-hosted dashboard to manage [Jules AI](https://jules.google.com) coding sessions, workflows, integrations, runbooks, templates, and alerts.

## Features

- **Sessions** — browse, filter, and track Jules AI coding sessions with full activity history
- **Workflow Builder** — visual drag-and-drop workflow editor with reusable step templates
- **Integrations** — GitHub, Vercel, Linear, Slack, Discord, Sentry, Jira, Railway, Render, DataDog, Snyk, Email, and more
- **Runbooks** — define and reuse operational playbooks linked to sessions
- **Templates** — save, share, and bulk export/import prompt and session templates
- **Alerts** — threshold-based alerts with email digest support
- **Command Palette** — global keyboard-driven navigation (`Ctrl+K`)
- **Feature Flags** — server and client-side feature gating per environment

## Prerequisites

- **Node.js** 18+
- **PostgreSQL** database — [Supabase](https://supabase.com) is the recommended host (free tier works)
- **Google OAuth** application — [Google Console](https://console.developers.google.com) → Credentials → OAuth 2.0 Client ID

## Quick Start

### 1. Clone

```bash
git clone https://github.com/Arudchayan/jules-orchestrator.git
cd jules-orchestrator
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and fill in the required values. At minimum you need:

| Variable | How to get it |
|----------|--------------|
| `AUTH_SECRET` | Run `openssl rand -base64 32` |
| `AUTH_GOOGLE_ID` | Google Console → OAuth 2.0 Client ID |
| `AUTH_GOOGLE_SECRET` | Google Console → OAuth 2.0 Client Secret |
| `DATABASE_URL` | Supabase → Project Settings → Database → Connection string (Transaction mode) |
| `INTEGRATION_CONFIG_ENCRYPTION_KEY` | Run `openssl rand -base64 32` |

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

## Environment Variables

Copy `.env.example` to `.env`. The full reference is in that file with comments. Required vars:

| Variable | Description |
|----------|-------------|
| `AUTH_SECRET` | NextAuth.js signing/encryption secret |
| `AUTH_GOOGLE_ID` | Google OAuth client ID |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret |
| `AUTH_TRUST_HOST` | Set `true` when behind a reverse proxy |
| `DATABASE_URL` | PostgreSQL connection string (pooler URL for Supabase) |
| `DIRECT_URL` | PostgreSQL direct connection (non-pooled, for migrations) |
| `INTEGRATION_CONFIG_ENCRYPTION_KEY` | Encrypts stored integration credentials at rest |

All other variables in `.env.example` are optional and only required for their respective integrations (GitHub, Slack, Linear, etc.).

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | [Next.js 15](https://nextjs.org) App Router |
| Database | PostgreSQL via [Prisma](https://prisma.io) |
| Auth | [NextAuth.js v5](https://authjs.dev) |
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
| All checks (lint + types + tests + build) | `npm run test:all` |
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

```bash
DATABASE_URL="your-db-url" npm run build
npm start
```

Set `AUTH_TRUST_HOST=true` when running behind a reverse proxy (nginx, Caddy, etc.).

### Health check

`GET /api/ping` returns `{ "db": "ok" | "unconfigured" | "error" }` — useful for deploy validation.

## Feature Flags

Opt features in/out without code changes:

```bash
# Disable specific features (hidden from nav + APIs return 403)
NEXT_PUBLIC_FEATURES_DISABLED=runbooks,alerts

# Re-enable a built-in disabled feature
NEXT_PUBLIC_FEATURES_ENABLED=some-feature
```

See `src/lib/feature-flags.ts` for the built-in disabled set and `docs/FEATURES_AND_MOCKS.md` for full documentation.

## Contributing

See [AGENTS.md](AGENTS.md) for project architecture notes, gotchas, and AI assistant context that's useful for contributors.

## License

MIT — see [LICENSE](LICENSE).
