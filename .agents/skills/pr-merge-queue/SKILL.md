---
name: pr-merge-queue
description: >
  Drains a GitHub repo's open pull requests: classifies merge-ready PRs (clean
  merge state, passing check rollup), merges them in a safe order, then for
  each remaining PR merges the default branch, resolves conflicts, runs local
  verification including npm run build (Vercel-style next build and postbuild),
  pushes, and merges when green. Use when the user asks to merge open PRs,
  clear the PR backlog, merge green PRs first, fix and merge branches, or run
  a PR merge queue workflow across repos with gh CLI.
---

# PR merge queue

## When this applies

Use this workflow when the user wants to **merge many open PRs** in a controlled way: optionally **green-first**, then **one branch at a time** with **conflict resolution** and **verification**, without hand-waving.

## Preconditions

- **GitHub CLI** (`gh`) authenticated for the repo (`gh auth status`).
- Permission to **merge** (and optionally **`--admin`** bypass; only if the user explicitly accepts bypassing failing/pending checks).
- **Clean working tree** or **stash** local changes before switching branches.

## 1. Detect the default branch

Do **not** assume `main`. Resolve the merge target:

```bash
gh repo view --json defaultBranchRef --jq .defaultBranchRef.name
```

Use that name (often `main` or `master`) everywhere below as `BASE`.

## 2. Inventory open PRs

```bash
gh pr list --state open --json number,title,isDraft,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup
```

### "Green" (merge-ready) definition

Treat a PR as **green** when all hold:

- `isDraft` is false
- `mergeable` is `MERGEABLE` (not `CONFLICTING`)
- `mergeStateStatus` is `CLEAN` (not `UNSTABLE`, `DIRTY`, `BLOCKED`, `UNKNOWN` unless the user agrees to wait/refresh)
- `reviewDecision` is not `CHANGES_REQUESTED`
- **Check rollup**: every `StatusContext` has `state == "SUCCESS"`; every `CheckRun` is `COMPLETED` with `conclusion` in `SUCCESS`, `SKIPPED`, or `NEUTRAL`

On Windows, **`jq` may be missing**; use **`gh ... --json` + a small Node script** or write JSON to a file and filter in Node.

### Merge order for the green batch

Merge **oldest green PR first** (lowest PR number in the green set). Each merge updates `BASE`; the next PR may need `git fetch origin BASE && git merge origin/BASE` on its branch if GitHub shows it behind or checks go red.

## 3. Merge the green batch

For each green PR in order:

1. `gh pr view <n>` — quick sanity on title and scope.
2. `gh pr merge <n> --squash` (or `--merge` / `--rebase` per team policy).
3. If merge fails (conflicts, base moved): check out the PR branch, merge `origin/BASE`, resolve, push, re-check rollup, merge again.

## 4. Remaining PRs: one at a time

Pick an order (e.g. **newest first** among leftovers, or **oldest first**) and **stick to it**. For each PR `N`:

1. **Checkout**  
   `gh pr checkout N`

2. **Update from base**  
   `git fetch origin <BASE>`  
   `git merge origin/<BASE> -m "Merge <BASE> into PR N"`  
   Resolve conflicts; prefer **keeping upstream architecture** when a PR accidentally carried an obsolete large file vs modular replacement—inspect `git show` / diff for the PR's *intent*.

3. **Verify** (adapt to repo docs, e.g. `AGENTS.md` / `package.json`):

   - At minimum: **`npm run typecheck`** (or repo equivalent) and **`npm run test:unit`** if present.
   - **Production build** (matches Vercel / `next build` and any **`postbuild`** hooks): run **`npm run build`** on the PR branch after merging `BASE`. Fix failures before pushing; do not rely only on typecheck—Next file tracing, `next.config` (e.g. wrong `outputFileTracingRoot` in a non-monorepo), and postbuild scripts often fail only here.
   - If the repo documents env requirements for build (e.g. `DATABASE_URL` under `NODE_ENV=production`), provide them locally or use the repo’s documented escape hatch only when appropriate.
   - If **lint fails on default branch too**, do not block the whole queue on lint unless the user asks to fix repo-wide lint.

4. **Push**  
   `git push origin HEAD`

5. **Merge**  
   - Prefer: wait until rollup is green, then `gh pr merge N --squash`.  
   - Optional: `gh pr checks N --watch` for CI.  
   - If the user explicitly allows: `gh pr merge N --squash --admin` when checks are pending/unstable but risk is accepted.

6. **Refresh**  
   `git checkout <BASE> && git pull origin <BASE>` before the next PR.

## 5. Conflict hotspots (from experience)

- **`PERFORMANCE.md` / changelog ledgers**: often both sides add sections—**keep both** ledger entries in chronological order, remove markers, dedupe duplicate `##` headers where sensible.
- **`package-lock.json`**: regenerate with `npm install` after conflict if policy allows; otherwise take upstream and re-run install.
- **Renamed/split modules** (e.g. monolith → `export … from "./foo/bar"`): prefer **upstream barrel** and re-apply the PR's *functional* edits in the new paths.
- **`next.config` `outputFileTracingRoot`**: only set this when the app truly lives under a monorepo root; pointing it above the app repo breaks Vercel tracing (`ENOENT` on `.next/routes-manifest.json` or doubled `/vercel/path0/...` paths). For a **single-package** repo, omit it or set it explicitly to **this app directory** (not `../../`). If Next warns about **multiple lockfiles** (e.g. parent `Repos/package-lock.json`), fix the stray lockfile or set tracing root to the app folder per Next docs—do not copy monorepo `../../` values from other projects.

## 6. Completion report

End with:

- Count of **remaining open PRs**: `gh pr list --state open --json number | … length`
- **Merged** PR numbers (group green batch vs remainder if useful).
- Note if **`--admin`** was used and that branch protection / CI may differ on other repos.

## 7. Using this skill in another repo

- **Project-local** (team shares it): keep under **`.agents/skills/pr-merge-queue/`** (this repo) or **`.cursor/skills/pr-merge-queue/`** per your team layout.
- **Personal (all repos)**: copy the `pr-merge-queue` folder to **`~/.cursor/skills/pr-merge-queue/`** on your machine, then say e.g. *"follow the pr-merge-queue skill"* in any repo that uses `gh` and the same stack.

## 8. Do not

- Merge without a quick **view** of what the PR touches when the user cares about safety.
- Assume **`main`** without checking.
- Leave **conflict markers** committed.
- Edit the user's **attached plan files** unless they ask to update the plan.
