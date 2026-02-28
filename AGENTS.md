# AGENTS.md

## Cursor Cloud specific instructions

### Project overview
Jules Orchestrator is a Next.js 15 (App Router) application for managing Jules AI coding sessions, workflows, and integrations. Single-repo, single-app architecture. Uses SQLite via Prisma, NextAuth.js for auth, and Tailwind CSS 4 for styling.

### Running the dev server
```bash
E2E_BYPASS_AUTH=true AUTH_TRUST_HOST=true npm run dev
```
The `E2E_BYPASS_AUTH=true` flag bypasses Google OAuth on localhost (guarded in middleware). Without it, all pages redirect to `/login` which requires Google OAuth credentials.

### Key commands
| Task | Command |
|------|---------|
| Dev server | `E2E_BYPASS_AUTH=true npm run dev` |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Unit tests | `npm run test:unit` |
| All checks | `npm run test:all` |
| DB push | `npx prisma db push` |
| Generate Prisma client | `npx prisma generate` |

### Gotchas
- **CSS hot-reload**: If you see MIME type errors for CSS files after modifying layout or globals.css, delete `.next` and restart the dev server (`rm -rf .next && E2E_BYPASS_AUTH=true npm run dev`).
- **Prisma client**: Must run `npx prisma generate` after modifying `prisma/schema.prisma`. The `npm run build` script includes this automatically.
- **Test environment**: jsdom does not evaluate CSS media queries. Components using both mobile/desktop layouts must use the `useIsMobile()` hook from `@/hooks/use-mobile` for conditional rendering rather than CSS-only `hidden md:block` patterns, otherwise tests that use `findByText` will find duplicate elements.
- **Auth in tests**: Playwright config sets `E2E_BYPASS_AUTH=true` automatically. API routes check this env var to skip auth.
