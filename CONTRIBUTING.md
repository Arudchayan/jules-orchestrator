# Contributing to Jules Orchestrator

> **Sunset notice:** Jules Orchestrator is no longer actively maintained because Jules AI was discontinued. This document is kept as a historical development guide and starting point for forks. Pull requests and issues may not be reviewed. The code is available under the MIT license for reuse and adaptation.

Thank you for considering contributing! This document outlines the historical process and project conventions.

## Code of Conduct

By participating, you agree to uphold the [Code of Conduct](CODE_OF_CONDUCT.md). Be respectful, constructive, and professional.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/<your-username>/jules-orchestrator.git`
3. Set up the dev environment (see [README](README.md#quick-start))
4. Create a feature branch: `git checkout -b feat/my-feature`

## Development workflow

```bash
# Start dev server (bypasses auth locally)
E2E_BYPASS_AUTH=true npm run dev

# Run checks before committing
npm run test:all        # lint + typecheck + unit + bench + build
npm run test:unit       # unit tests only
npm run test:e2e        # Playwright E2E (starts its own dev server on port 3100)
npm run lint            # ESLint
npm run typecheck       # TypeScript compilation check
```

## Pull Request Guidelines (historical)

- This project is sunset, so PRs are not actively reviewed; fork freely under the MIT license
- Branch from `master`, PR back to `master`
- Keep PRs focused — one feature/fix per PR
- Prefix branch names: `feat/`, `fix/`, `chore/`, `refactor/`, `docs/`
- Include tests for new functionality
- Ensure CI passes (lint, typecheck, tests, build)
- Update documentation if changing public APIs or adding features

## Code Style

- We use ESLint (flat config). Format with your editor's ESLint/Tailwind tooling; there is no separate Prettier config in this repo.
- React components use the App Router pattern (server components by default, `"use client"` only where interactivity is needed)
- TypeScript strict mode enforced — no `any` unless absolutely necessary
- Import order: built-in → external → internal → relative
- Tailwind CSS 4 utility classes (no CSS modules unless needed for complex animations)

## Cut list / do not reintroduce

Month 1 is the Jules fleet triage console. Do not reintroduce shipped-feature claims or UI affordances for runbooks, the alertRules product, workflow Simulate, or phantom integration webhooks unless the corresponding roadmap work lands with real implementation and tests.

## Testing

- **Unit tests**: Vitest + Testing Library. Run `npm run test:unit`
- **Benchmarks**: Vitest bench. Run `npm run test:bench`
- **E2E**: Playwright. Run `npm run test:e2e` (starts its own dev server on port 3100)
- **Accessibility**: axe-core via `e2e/a11y.spec.ts`
- **Perf budgets**: Route targets documented in `docs/PERF_BASELINE_M1.md`

## Commit Messages

Use conventional commits:
- `feat:` — new feature
- `fix:` — bug fix
- `refactor:` — code change without feature/fix
- `perf:` — performance improvement
- `docs:` — documentation
- `chore:` — tooling, deps, CI

## Release Process (historical)

The project is sunset and no longer publishes releases. The historical process was:

1. Ensure all CI checks pass on `master`
2. Run `npm run test:all` locally
3. Verify each enabled feature via manual QA
4. Tag release: `git tag v0.x.0 && git push --tags`
5. Deploy (Vercel formerly deployed `master`)

## Development Notes & Gotchas

### Auth in local development
- `E2E_BYPASS_AUTH=true` bypasses Supabase auth on localhost (middleware requires loopback). Without it, all pages redirect to `/login` which requires Supabase credentials.
- In `NODE_ENV=production`, `E2E_BYPASS_AUTH` is ignored unless `ALLOW_INSECURE_AUTH_BYPASS=true` (local Docker Compose only). Never set these on a public host.
- With bypass active and **no** Supabase session, `GET /api/integrations` returns `{ "integrations": [] }` and does not resolve a database user (avoids leaking another user's data).

### Docker Compose
```bash
npm run setup
docker compose up
```
See `docker-compose.yml` header comments — local development only.
### CSS hot-reload issues
If you see MIME type errors for CSS files after modifying layout or `globals.css`, delete `.next` and restart:
```bash
rm -rf .next && E2E_BYPASS_AUTH=true npm run dev
```

### Prisma client
Run `npx prisma generate` after modifying `prisma/schema.prisma`. `npm install` / `postinstall` also runs `prisma generate`.

### Local agent scratch dirs

Do not commit `.omo/`, `.sisyphus/`, `.Jules/`, or similar assistant working directories — they are gitignored.

### Architecture

See `docs/adr/` for architectural decision records (Prisma workflow engine, Jules key vaulting, Jules bridge boundary).

### Test environment caveats
- jsdom does not evaluate CSS media queries. Components using both mobile/desktop layouts must use the `useIsMobile()` hook from `@/hooks/use-mobile` for conditional rendering rather than CSS-only `hidden md:block` patterns, otherwise tests that use `findByText` will find duplicate elements.
- Playwright config sets `E2E_BYPASS_AUTH=true` automatically. API routes check this env var to skip auth.

### Database in production builds
`npm run build` runs with `NODE_ENV=production`, so a valid `DATABASE_URL` must be present in the environment. `/api/ping` includes a timed `db` check (`up` / `down` / `unconfigured`) plus a `jules` reachability check for deploy checks; it answers HTTP 503 while degraded.

### Login page timing
For the `/login` page specifically, the `page.tsx` default export is an async server component that awaits a promise to allow the Supabase client to settle (an alternative would be to read the session on the client). Future refactors should prefer a synchronous check or move the session read to the layout.

### E2E tests port
E2E tests target port **3100** by default (set in `playwright.config.ts`). Override with `PW_PORT` or `PW_BASE_URL`.
