# Session layout regression — verified 2026-05-21

**Environment:** https://jules.arudchayan.com/ (authenticated production)  
**Method:** cursor-ide-browser MCP, full-page + viewport screenshots, control interaction, CDP viewport resize  
**Artifacts:** `screenshots/11-issue-*.png`

## Verdict

| Page | Desktop (~1920px) | Mobile (390×844) | Overall |
|------|-------------------|------------------|---------|
| `/sessions/new` | **Bad** — usable but cramped scroll, wasted width | **Unusable** — bottom nav covers form/actions | Confirmed |
| `/sessions/[id]` (completed) | **Bad** — dense header, diff strip, nested scroll | **Bad** — header/actions don’t stack (sidebar still visible in test) | Confirmed (density) |
| `/sessions/[id]` (active/running) | **Unusable** — fixed chat bar obscures feed | **Unusable** (expected; same root cause) | Confirmed via code + prior `04-session-detail.png` |

**User report (“completely terribly formatted, overlaps, utterly unusable”):** **Yes**, especially on **mobile** for New Session and on **active** Session Detail (chat composer). Desktop New Session is overstated as “unusable” but still **bad**.

---

## `/sessions/new`

### Mobile (390px) — unusable

1. **Fixed bottom nav (`MobileNav`, `z-50`) overlaps form** — Cancel / Start Session and lower repository rows sit under the pill nav (`11-issue-sessions-new-mobile.png`, `11-issue-sessions-new-filled-bottom.png`). Shell `pb-[calc(4.75rem+…)]` is insufficient once repo + branching expand.
2. **Content column ~20% viewport width** — main column pinned left; ~80% empty canvas (broken responsive / inset width).
3. **Repository list clipped** — `max-h-[220px]` internal scroll inside an already truncated card; last repos unreachable without scrolling behind nav.
4. **Nav label truncation** — “Integrations” → “Integrati…”.

### Desktop — bad (not full unusable)

1. **Dual scrollbars** — `SidebarInset` page scroll + repo list `overflow-y-auto` (`max-h-[220px]`).
2. **Narrow form (`max-w-3xl`)** — large dead zone right of card (`11-issue-sessions-new-viewport.png`; matches prior `07-sessions-new.png`).
3. **Full-page capture** — Task Details card bottom can clip before footer actions until page scroll (`11-issue-sessions-new-full.png`); actions exist in DOM after scroll.

### Compared to `07-sessions-new.png`

Prior stress test desktop shot matches current desktop viewport: **no new desktop overlap**; regression is **mobile + expanded form state** (branching after repo select).

---

## `/sessions/[id]`

### Active / running sessions — unusable (chat overlap)

`ChatInput` is `position: absolute; bottom: 0` with a tall gradient (`chat-input.tsx`). `ChatFeed` scroll area has **no bottom padding** to reserve space. On active states (`QUEUED`, `IN_PROGRESS`, `AWAITING_USER_FEEDBACK`, etc.) the composer covers:

- Key Events / diff chips  
- Latest activity rows  
- “Connected to Jules Orchestrator v1-alpha” footer line  

**Evidence:** prior `04-session-detail.png` (Running + chat bar over Key Events). Current completed session hides chat (`isActive` false) so overlap not visible in `11-issue-session-detail-*.png` but **code path unchanged**.

**Fix direction:** flex layout with non-overlapping footer (not absolute), or `pb-*` on scroll container ≥ composer height.

### Desktop (completed) — bad

1. **Session header** — `flex justify-between` with 6+ action buttons, no `flex-wrap` / mobile stack (`session-header.tsx`); crowds title on narrower desktop.
2. **MiniTimeline** — horizontal diff strip; scrollbar tight on pill buttons (`11-issue-session-detail-viewport.png`).
3. **Page shell** — `h-[calc(100dvh-7.5rem)]` + negative margins; single inner `.overflow-y-auto` (`scrollHeight` ~3681px) — assistant + PR + timeline + feed compete for fixed height; awkward scroll bands.
4. **Assistant expanded by default** on detail — adds vertical bulk above feed.

### Compared to `04-session-detail.png`

Same session family; **Running** shot shows chat overlap. **Completed** shots (`11-issue-*`) show overlap resolved only because chat is hidden, not because layout was fixed.

---

## Screenshots (this run)

| File | Notes |
|------|--------|
| `11-issue-sessions-new-viewport.png` | Desktop top of form |
| `11-issue-sessions-new-full.png` | Full page, repo list |
| `11-issue-sessions-new-mobile.png` | 390px — nav overlap |
| `11-issue-sessions-new-filled-bottom.png` | Repo + branching, actions under nav |
| `11-issue-session-detail-viewport.png` | Desktop completed |
| `11-issue-session-detail-full.png` | Full page completed |
| `11-issue-session-detail-mobile.png` | 390px emulation (sidebar still visible — breakpoint/CSS may not match real device) |

---

## Recommended fixes (priority)

1. **P0** — Session detail: remove absolute chat bar; reserve bottom inset on scrollable feed.  
2. **P0** — New session mobile: increase bottom padding above `MobileNav`; ensure main column `w-full` on small screens.  
3. **P1** — Session header: stack actions below title on `md` down.  
4. **P2** — New session desktop: widen card or center; reduce nested scroll (taller repo list or page-only scroll).

---

## Remediation (2026-05-21, local)

Implemented in app code (not re-shot in production): **Jules API key** same-tab `CustomEvent` + `useJulesApiKeyConfigured` hook; sessions list skeleton until mounted when a key exists; settings **Save API key** → toast + redirect `/sessions`; session detail **non-overlapping** `ChatInput` flex footer; **extra bottom padding** on `/sessions/new`; repo list `max-h-[min(40dvh,320px)]`; **sticky** submit cluster above mobile nav; session header **wrap/stack**; breadcrumb **session title** via context; integrations dialogs **`onCloseAutoFocus`**; workflows **Export** tooltip when empty; workflow editor **Save / Save Layout** tooltips when `layoutJson` exists; assistant **collapsed by default** except on session detail desktop; onboarding tour **only after** catalog has sessions; Playwright **`sessions-new-mobile.spec.ts`** asserts Start Session sits above fixed nav.
