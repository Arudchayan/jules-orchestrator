# AGENTS.md

## Cursor Cloud specific instructions

### Project overview
Jules Orchestrator is a Next.js 15 (App Router) application for managing Jules AI coding sessions, workflows, and integrations. Single-repo, single-app architecture. Uses PostgreSQL via Prisma, **Supabase Auth** for authentication, and Tailwind CSS 4 for styling.

### Running the dev server
```bash
E2E_BYPASS_AUTH=true AUTH_TRUST_HOST=true npm run dev
```
The `E2E_BYPASS_AUTH=true` flag skips the authenticated-user check on **localhost** only (see `src/middleware.ts`). Use it for Playwright and local UI work without signing in. Without it, unauthenticated visitors are redirected to `/login` (Supabase email/password and related flows).

### Key commands
| Task | Command |
|------|---------|
| Dev server | `E2E_BYPASS_AUTH=true npm run dev` |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Unit tests | `npm run test:unit` |
| All checks | `npm run test:all` |
| E2E (Playwright) | `npm run test:e2e` (dev server defaults to port **3100** via `playwright.config.ts`; override with `PW_PORT` / `PW_BASE_URL`) |
| DB push | `npx prisma db push` |
| Generate Prisma client | `npx prisma generate` |
| LOC inventory (`src/`) | `npm run inventory:loc` (add `-- --json` for machine-readable) |
| Dead files / deps (Knip) | `npm run inventory:knip` (files + dependencies only; shadcn re-exports omitted) |

### Feature flags
- **`NEXT_PUBLIC_FEATURES_DISABLED`**: comma-separated keys to hide nav/command items and block matching pages (redirect to `/`) and APIs (**403** JSON `{ "error": "feature_disabled", "feature": "<key>" }`).
- **`NEXT_PUBLIC_FEATURES_ENABLED`**: comma-separated keys to opt in (removes from the built-in disabled set).
- Built-in defaults: see `BUILTIN_DISABLED_FEATURES` in `src/lib/feature-flags.ts`. Inbound webhooks under `/api/integrations/*/webhook` are never blocked. See `docs/FEATURES_AND_MOCKS.md`.

### Icon sizes (Lucide)
Use a small scale for consistency: **xs** `h-3 w-3`, **sm** `h-4 w-4` (inline with text), **md** `h-5 w-5`, **lg** `h-6 w-6`, **xl** `h-8 w-8` (hero / empty states).

### Data: client vs server
- **Zustand + `localStorage`** (see `src/lib/store.ts`): workflows, templates, skills, runbooks, alerts, and related UI state are primarily client-persisted unless a screen explicitly loads from an API.
- **Prisma / PostgreSQL**: users, teams, integrations, sessions, activity logs, webhooks, and other models in `prisma/schema.prisma` are server-side. Prefer APIs + Prisma when adding multi-user or durable server truth.

### E2E auth and integrations API
- With `E2E_BYPASS_AUTH=true` and **no** authenticated user session, **`GET /api/integrations`** returns `{ "integrations": [] }` and does not resolve a database user by `findFirst` (avoids leaking another user’s data). Use a real session or test cookies when E2E needs non-empty integration lists.

### Release browser QA
- Before shipping, manually hit each **enabled** feature (sidebar + direct URLs): confirm primary flow works. If something is still broken, add its key to `BUILTIN_DISABLED_FEATURES` or `NEXT_PUBLIC_FEATURES_DISABLED`, then confirm nav/command menu hide it and routes/APIs are blocked. See `docs/FEATURES_AND_MOCKS.md`.

### Product quality scorecard
- Independent rubric (delivery, tests, **code quality**, **code completion**, **performance**, **usability**, security, observability, docs): [`docs/PM_SCORECARD.md`](docs/PM_SCORECARD.md).

### Gotchas
- **`DATABASE_URL` in production builds**: `npm run build` runs with `NODE_ENV=production`, so a valid `DATABASE_URL` must be present in the environment (or use `SKIP_ENV_VALIDATION` only where appropriate). `/api/ping` includes a `db` field: `"ok"`, `"unconfigured"`, or `"error"` for deploy checks.
- **CSS hot-reload**: If you see MIME type errors for CSS files after modifying layout or globals.css, delete `.next` and restart the dev server (`rm -rf .next && E2E_BYPASS_AUTH=true npm run dev`).
- **Prisma client**: Must run `npx prisma generate` after modifying `prisma/schema.prisma`. The `npm run build` script includes this automatically.
- **Test environment**: jsdom does not evaluate CSS media queries. Components using both mobile/desktop layouts must use the `useIsMobile()` hook from `@/hooks/use-mobile` for conditional rendering rather than CSS-only `hidden md:block` patterns, otherwise tests that use `findByText` will find duplicate elements.
- **Auth in tests**: Playwright config sets `E2E_BYPASS_AUTH=true` automatically. API routes check this env var to skip auth.
