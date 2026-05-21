# Expert UI/UX reviews — Jules Orchestrator (production)

**Target:** https://jules.arudchayan.com/  
**Method:** Authenticated browser crawl, full-page screenshots, control-level stress test  
**Artifacts:** `screenshots/`, `SCREENSHOT_INDEX.md`, `NAVIGATION_LOG.md`

---

**Post-remediation (2026-05-21):** API key presence is reactive across tabs via `JULES_API_KEY_CHANGED_EVENT` + `useJulesApiKeyConfigured`; Sessions avoids the “API key required” flash during initial catalog load; Settings routes to Sessions after a validated save; session chat uses a flex footer; new-session mobile gets extra shell padding, shorter repo scroller, and sticky actions; expert P1 items (tour gate, breadcrumb title, identity dedupe, bulk chip, export tooltip, integration focus, save copy) are addressed in code—re-verify on the next production crawl.

## Executive summary

Jules Orchestrator presents a **coherent dark-first SaaS shell** with strong information scent (Delivery / Automation tags, breadcrumbs, command palette) and credible empty states. A **2026-05-21 code remediation** aligned Sessions/Dashboard on API-key readiness (custom event + shared hook), removed the session-list “configure” flash during load, and tightened mobile session flows; production screenshots above predate those changes. The product remains most comfortable for power users once the Jules API key is configured; residual risk is **environment-specific layout** (mobile nav, dense headers) until re-captured on deploy.

**Top 5 fixes**

1. **Unify API-key readiness** across `/`, `/sessions`, and hooks—one source of truth, no “configure” banner after successful save.
2. **Default Sessions to a loaded state** (show spinner, then data) instead of “API key required” flash.
3. **Reduce duplicate identity chrome** (email twice in Settings; “Account” vs email in sidebar).
4. **Pause onboarding tour** until sessions list has rendered (or gate on `sessions.length > 0`).
5. **Harden integration card hit targets** when modals open/close (fix `pointer-events` stacking).

| Priority | Count | Theme |
|----------|-------|--------|
| P0 | 1 | API key / session list desync |
| P1 | 4 | Identity, filters, dashboard metrics, tour timing |
| P2 | 6+ | Polish, a11y, density, copy |

---

## 1. Don Norman — affordances, signifiers, conceptual model

*Persona: cognitive psychology of everyday design; gulfs of execution and evaluation.*

### Conceptual model

Users will model the app as: **Supabase account** (who I am) + **Jules API key** (what I can automate) + **Sessions/Workflows** (work in flight). Today those three layers **leak into each other visually** but not logically: Settings says the key is configured while Sessions still signifiers “you are blocked.” That creates a **broken conceptual model**—the system appears to lie.

The dashboard “Connect your Jules account” card uses the same language as the Sessions gate (“Add your Jules API key in Settings”). Good **consistent signifier**, bad **inconsistent system state** when only one page updates.

### Signifiers and affordances

**Strengths**

- Primary actions are visibly button-shaped (blue fills): Sign In, Save API Key, New Session, Create workflow.
- Filter chips use pressed/released states—clear toggle signifiers.
- Workflow editor: “Start” node + “Add Step” reads as a pipeline metaphor; React Flow minimap signifies navigable canvas.
- Integration cards use whole-card buttons with title + description—affordance of “tap to connect.”

**Weaknesses**

- **Disabled Export** on workflows with zero items is correct, but there is no inline explanation (signifier of *why* disabled).
- Session row **Actions** menus are collapsed with no visible cue beyond label—consider kebab icon for universal recognition.
- “Message waiting for feedback” in header reads as status but looks like a disabled button—ambiguous signifier (notification vs action).

### Feedback

Saving the API key shows **“Validating…”** then **“API Key configured”**—excellent immediate feedback. Failure to propagate that state to Sessions is a **evaluation gulf**: user completed execution in Settings but cannot evaluate success on the primary work surface.

### Error prevention & recovery

- Connect integration modal disables **Connect** until required secrets—good prevention.
- **Clear All Data** and **Delete session** are present; stress test skipped destructive paths—ensure confirmation dialogs (not verified here).
- Forgot-password flow is minimal and recoverable (Back to Sign In)—good.

### Recommendations (Norman)

1. Single **connection status** component in shell header: Connected / Connecting / Not configured—drives dashboard and sessions.
2. After key save, **route user to Sessions** with success toast—not back to ambiguous dashboard.
3. Replace disabled controls with tooltip signifiers (“Export available when ≥1 workflow exists”).

---

## 2. Steve Krug — “Don’t Make Me Think”

*Persona: self-evident navigation, scannability, omission of happy talk.*

### First impressions

Login page passes the **squint test**: one card, one job. “Welcome Back” is mild happy talk but acceptable. Forgot password link is where users expect it.

Post-login, the sidebar hierarchy (Dashboard → Jules → Automation) is **scannable**. Sub-items indented under parents match mental models. Breadcrumbs reinforce location on inner pages.

### What forced me to think

1. **“API key required” on Sessions** after I had just configured the key—I had to think whether I mis-saved, used wrong key, or needed refresh. (Clicking **Active** eventually loaded 12 sessions—extra mental step.)
2. **Dashboard still saying “Configure API Key”** while command palette listed real session IDs—two truths.
3. **“CONFIGURED: 0”** on workflows list despite creating a workflow—jargon mismatch (configured vs total).
4. **Session ID in breadcrumb** (`11830324098548819721`)—not human-scannable; title appears in H1 but breadcrumb doesn’t use it.
5. **“DELIVERY” / “AUTOMATION”** eyebrow labels—insider vocabulary; fine for teams, unclear for first visit.

### Scannability

Sessions table: title links work; status metrics (Visible / Active / Needs review / Failed) are **excellent at-a-glance** once data loads. Search placeholder is specific (“title, prompt, or repository”)—good.

Integrations page: category headings (Deployment, CI, Notification) help scanning. Twelve cards in one scroll is dense but acceptable for catalog UX.

### Noise

- Duplicate email in Settings Account panel—noise, looks like a bug.
- Assistant panel on sessions list duplicates capabilities available on session detail—acceptable if collapsed by default (it was expanded during test—adds noise).

### Recommendations (Krug)

1. **Remove false empty states**—never show “API key required” if key exists in client storage.
2. Breadcrumb: `Sessions > Innovator Autonomous…` (truncated title), not raw ID.
3. Rename metrics: **“With steps”** instead of “Configured” on workflows.
4. Default **Assistant collapsed** on list pages; expand on detail only.
5. Run a **5-second test** with a new user after key setup—measure time to first session opened.

---

## 3. Jakob Nielsen — heuristic evaluation

*Persona: 10 usability heuristics, severity 0–4.*

| # | Heuristic | Score | Finding |
|---|-----------|-------|---------|
| 1 | Visibility of system status | **3** | API key state inconsistent; “Validating…” good; session list delayed |
| 2 | Match real world | 2 | Agent names long but domain-appropriate; numeric session IDs in nav not real-world |
| 3 | User control & freedom | 1 | Skip tour, Cancel on modals, Back to sessions—good |
| 4 | Consistency & standards | 2 | Light/dark via radio + header toggle + command menu—three entry points (OK if synced) |
| 5 | Error prevention | 1 | Disabled Connect until fields filled |
| 6 | Recognition vs recall | 2 | Command palette aids recognition; repo search on new session aids recall |
| 7 | Flexibility & efficiency | 1 | Ctrl+K, filters, keyboard shortcut hints—strong for experts |
| 8 | Aesthetic & minimalist design | 2 | Clean; session detail activity feed dense |
| 9 | Help users recover from errors | 2 | Open Settings links from gates; recovery path exists but state wrong |
| 10 | Help & documentation | 1 | Quick Tour on sessions; Get your key → external link |

**Severity 4 (usability catastrophe):** none observed in happy path.

**Severity 3:** API key / sessions desync (Heuristic 1).

**Severity 2:** Breadcrumb IDs; integration click blocked after modal; tour before data.

### Deep dive: Sessions list

- **H1 + metrics + filters + table** = standard admin pattern—learnable.
- **Group by repo** toggle state not exercised deeply; ensure pressed state visible in screenshots for docs.
- **Load more** present—pagination heuristic OK.

### Deep dive: Workflow editor

- React Flow **attribution link** visible—fine.
- Undo/redo disabled initially—needs tooltip (Heuristic 1).
- **Save** vs **Save Layout**—two save verbs; risk of confusion (Heuristic 4).

### Recommendations (Nielsen)

1. Fix P0 status visibility before any marketing push.
2. Add **skeleton loaders** on Sessions (0→12 jump confuses).
3. Unify save language on workflow editor.
4. Document keyboard shortcuts in-app (? option exists in palette—verify modal).
5. Retest with **feature flags off** paths (not in scope for this deploy).

---

## 4. Kat Holmes — inclusive design & mismatched interactions

*Persona: *Mismatch*; designing for disability, context, and stress; exclusion happens when environment fails the person.*

### Mismatched interactions observed

1. **Cognitive load under setup:** Users who struggle with API keys face a **double gate** (Supabase login + Jules key) with contradictory feedback—excludes stressed or non-technical users even if WCAG passes.
2. **Long agent titles** (“Innovator: Autonomous Engineering Agent for Incremental Features”)—screen reader users hear enormous strings; low-vision users get truncation without accessible full name on list rows.
3. **Tour overlay** during first Sessions visit—covers content; motion-sensitive users may find spotlight jumping between steps stressful.
4. **Light theme switch** mid-session—good for photophobia, but sudden flip without “theme changed” announcement for screen readers.
5. **Touch targets:** Filter chips and sidebar items appear adequate on desktop; mobile not tested (likely `useIsMobile` split)—risk of duplicate DOM if CSS-only hiding.

### Sensory & motor

- Contrast on dark login is strong; light settings mode maintains readable text.
- **Show** buttons on secret fields support motor-impaired users who paste slowly—good.
- Voice input on session detail (**Start voice input**)—inclusive if labeled and optional; verify consent/error states.

### Language & context

- English-only UI; date format US (`5/21/2026`)—international teams may mismatch.
- “Needs review” metric—clear for dev teams; define in glossary for PMs.

### Recommendations (Holmes)

1. **Plain-language connection wizard**: Step 1 account ✓ → Step 2 paste key → Step 3 pick repo → done, with one success screen.
2. `aria-live` region for API key save and session load counts.
3. Tour: offer **“Don’t show again”** persist; respect `prefers-reduced-motion`.
4. List rows: `aria-label="{title}, {status}, {repo}"` not raw ID.
5. Audit **focus trap** in integration modals and command palette.

---

## Appendix — Brad Frost (atomic design, brief)

Component reuse is strong: cards, sidebar, command dialog, metric tiles share radii and typography. Gaps: **button width inconsistency** (full-width Save API Key vs inline Update Password) and **status badges** (Running vs SETUP REQUIRED) could be one badge primitive. Document tokens for eyebrow labels (DELIVERY/AUTOMATION) vs page titles.

---

## Test coverage summary

| Area | Pages | Controls clicked | Screenshots |
|------|-------|------------------|-------------|
| Auth | 2 | Sign In, fields | 2 |
| Dashboard | 1 | CTA, command palette | 2 |
| Sessions | 4 | Filters, tour, row, assistant | 5 |
| Workflows | 3 | Create, editor, add step | 3 |
| Integrations | 1 | Cards, modals | 1 |
| Settings | 1 | Key save, theme | 3 |

**Stress test status:** Complete with artifacts in repo. Re-run after P0 fix to validate Sessions/Dashboard agreement.

---

## Session layout regression (verified 2026-05-21)

Follow-up browser pass on `/sessions/new` and `/sessions/[id]` confirms the user report for **mobile New Session** and **active Session Detail** (fixed chat composer overlaps feed — see `SESSION_LAYOUT_ISSUES.md` and `screenshots/11-issue-*.png`). Desktop New Session remains **bad** but usable; completed Session Detail is **bad** (header density, nested scroll) without chat bar. Prior `04-session-detail.png` already captured Running-state overlap; `07-sessions-new.png` matches current desktop layout.
