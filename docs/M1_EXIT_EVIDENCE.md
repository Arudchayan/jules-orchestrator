# Month 1 exit evidence

Date: 2026-07-25
Branch: `cursor/jules-ops-3month-roadmap-d62f`

## Exit gate summary

- Honesty inventory is green: `npm run inventory:honesty` exits 0 with `No false product claims found.`
- `/` redirects to `/inbox`: `src/app/page.tsx` calls `redirect("/inbox")`.
- Workflows and integrations are disabled by default: `src/lib/feature-flags.ts` sets `BUILTIN_DISABLED_FEATURES` to `["workflows", "integrations"]`.
- Coverage checklist A-F is complete: see `docs/ROADMAP_COVERAGE_CHECKLIST.md` Month 1 sections A, B, C, D, E, and F, all marked `DONE`.

## Fresh verification

```text
$ npm run inventory:honesty
No false product claims found.

$ npm run inventory:boundaries
Inbox module boundaries clean.

$ npm run typecheck
tsc -p tsconfig.typecheck.json --noEmit
```

All three commands exited 0 in this workspace.

## Sync script behavior

Script: `scripts/sync-jules-snapshots.mjs`

- Without required env, it no-ops honestly:
  - Missing `DATABASE_URL` and/or `JULES_API_KEY` prints `Skipping Jules snapshot sync; missing ...` plus usage.
  - No Prisma client is created in that path.
- With env, run:
  ```sh
  JULES_API_KEY=... DATABASE_URL=... npm run sync:jules
  ```
  Behavior:
  - Fetches Jules sessions from `https://jules.googleapis.com/v1alpha/sessions`.
  - Upserts `JulesSessionSnapshot` rows.
  - Records `SessionStateTransition` rows when state changes.
  - Updates `IngestCursor` key `jules-sessions`.
  - Retries 429 responses with `Retry-After` or exponential backoff.

## Demo scripts

### Trust Cut demo

```sh
npm run inventory:honesty
npm run inventory:boundaries
npm run typecheck
```

Manual route checks:

1. Open `/setup` and confirm it is Jules API-key focused.
2. Open `/` and confirm it lands on `/inbox`.
3. Confirm workflows/integrations are absent unless explicitly enabled by feature flags.

### Inbox Alpha demo

```sh
npm run sync:jules
npm run test:e2e:inbox
```

Expected behavior:

1. Without env, `npm run sync:jules` skips with clear missing-env usage.
2. With `DATABASE_URL` and `JULES_API_KEY`, sync writes snapshots/transitions and cursor state.
3. `/inbox` is the home route and presents NeedsYou-oriented triage.
