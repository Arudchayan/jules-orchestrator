# Jules Fleet Command Center — 3-Month Strangler Roadmap

**Audience:** Self-hosted small teams (1–20 users), own Postgres/Supabase  
**Strategy:** Strangler — keep Jules API bridge; rebuild inbox / automation / integrations / data plane under `src/modules/`  
**North star:** Efficiency, speed, and SOTA usability vs Devin Command Center / agent-ops inbox patterns — **not** a second Jules session IDE  
**Team size:** 8 senior full-stack + data engineers  
**Horizon:** 12 weeks (3 months), intentionally oversized backlog  

Related: [UI/UX Audit](./UI_UX_AUDIT_2026-06-16.md), [PM Scorecard](./PM_SCORECARD.md), [README](../README.md)

---

## 1. Why this plan exists

Jules (web + CLI + API) already owns: create task, plan, code in a VM, chat, diffs, pause, PR.

This repo today wraps that API in a dashboard that **overclaims** (runbooks, alerts, templates, 12 integrations) while the only robust path is session CRUD against `jules.googleapis.com`. Workflows are local/demo; integrations store secrets without ingress; Prisma models are ahead of the product.

**Product truth for the next 3 months:**

> Jules owns coding. This app owns **fleet triage, triggers, durable runs, and operator intelligence**.

If a screen does not help an operator **unblock, inspect, launch, or automate** Jules sessions faster than Jules web/CLI, it is cut or demoted.

---

## 2. Locked decisions

| Decision | Choice | Consequence |
|----------|--------|-------------|
| Audience | Self-hosted small teams (1–20) | Team/roles yes; multi-tenant billing no |
| Code strategy | Strangler (`src/modules/`) | No greenfield rewrite; Jules bridge stays |
| Home surface | `/inbox` kanban+list | Old chart dashboard demoted/deleted |
| Workflow engine | Prisma only | Zustand runner deprecated after migration |
| Integrations | Slack + GitHub + Linear only | Catalog cosplay removed |
| API key | Browser for personal Jules UI; encrypted server vault for automation | Automation does not depend on one laptop cookie |
| Out of scope | SaaS billing, runbooks product, replacing Jules runtime | Protect focus |

---

## 3. Competitive UX bar (non-negotiable)

Match what operators expect from Devin Command Center–class tools and agent-ops inboxes:

1. **One inbox** — Needs you / Running / Review / Done — not five vanity metric cards  
2. **State-first detail** — first viewport answers “what do I do now?”  
3. **Keyboard ops** — `j/k`, Enter, `a` approve, `r` reply, `o` open PR, `g` then `i/n/s`  
4. **Aging & SLA** — blocked cards show time waiting; stale runs surface first  
5. **Deep-link notifications** — Slack/Linear land on the exact action card  
6. **Perceived speed** — optimistic UI, SWR, SSE/delta sync; polling is a fallback  
7. **Escape hatch** — Open in Jules always one keystroke away  

### Success metrics (instrument from Week 2)

| Metric | Target |
|--------|--------|
| Time-to-unblock (open NeedsYou → send reply) p50 | < 20s |
| Inbox first meaningful paint (warm cache) | < 1.5s |
| Polling bandwidth vs current adaptive poll | −60% by W12 |
| False affordances (phantom webhook/routes/Simulate) | 0 |
| Dogfood: % of unblocks done in-app vs Jules-only | Track; aim rising MoM |

---

## 4. Architecture (strangler)

```text
src/modules/
  jules-bridge/     # facade over src/lib/jules-api.ts (no behavior fork)
  inbox/            # kanban/list, ranking, bulk actions
  session-ops/      # state-first detail, heroes, optimistic chat
  automation/       # durable Prisma workflows, runs, schedules
  integrations/     # webhook ingress; Slack/GitHub/Linear
  telemetry/        # sync, warehouse, ranking features, analytics
  shell/            # nav, command palette ops, /setup first-run
```

```mermaid
flowchart LR
  subgraph keep [Keep]
    JulesBridge["jules-bridge"]
  end
  subgraph modules [New modules]
    Inbox["inbox"]
    Detail["session-ops"]
    Auto["automation"]
    Integ["integrations"]
    Data["telemetry"]
  end
  JulesAPI["jules.googleapis.com"]
  JulesBridge --> JulesAPI
  Inbox --> JulesBridge
  Detail --> JulesBridge
  Auto --> JulesBridge
  Integ --> Auto
  Data --> Inbox
  Data --> Auto
  Data --> Integ
```

**Strangler rule:** old path works until new path is default. Dual-run behind flags; cut only after exit criteria.

App Router pages become thin adapters importing modules. Preserve CI: `lint`, `typecheck`, `test:unit`, `test:bench`, `build`, Playwright smoke.

---

## 5. Team of 8 — fixed roles

| ID | Role | Owns |
|----|------|------|
| R1 | Tech Lead / Architecture | Module boundaries, ADRs, API contracts, cut-list enforcement |
| R2 | FE Inbox | Kanban/list, filters, bulk, keyboard, empty/error |
| R3 | FE Session Ops | Heroes, composer, approve/PR, failure, a11y |
| R4 | BE Automation | Prisma engine as sole runner, run history, schedules |
| R5 | BE Integrations | Real webhooks, signatures, Slack/GitHub/Linear |
| R6 | DE Platform | Jules→warehouse ETL, event lake, retention, sync worker |
| R7 | DE Intelligence | Triage ranking, failure taxonomy, quota/anomaly |
| R8 | Perf / Platform / DX | Caching, SSE, CI gates, Playwright visual+a11y, budgets |

**Pairing rule:** every user-visible epic = FE+BE or FE+DE. No orphan UI.

**Weekly ritual (R1):**

- Mon — cut-list review (reject scope creep)  
- Wed — 30 min competitor UX bakeoff clip  
- Fri — dogfood with real Jules keys; file top 10 friction bugs  

---

## 6. MONTH 1 — Honesty, seams, foundation (Weeks 1–4)

**Theme:** Trust + skeleton  
**Exit:** No false claims; `/inbox` is home; sync snapshots exist; workflows/integrations flagged off

### 6.1 Workstream A — Honesty & deletion (R1, R8; all review)

| ID | Task | Files / notes |
|----|------|----------------|
| A1 | Rewrite README product story | `README.md` — fleet command center; drop runbooks/alerts/templates claims |
| A2 | Delete Workflow Simulate | `src/app/workflows/page.tsx`, `workflow-card.tsx`, tests |
| A3 | Remove phantom webhook URL UI | `connect-integration-dialog.tsx` |
| A4 | Collapse catalog to Slack, GitHub Actions, Linear | `integration-catalog.ts` — delete others |
| A5 | Strip phantom header route metadata | `app-header.tsx` (`scheduler`, `analytics`, `audit`, `templates`, `sources`, `models`, `skills`, …) |
| A6 | Fix or remove broken Running nav | `app-sidebar.tsx` — `/sessions?status=running` unused |
| A7 | Delete store-only dead collections | `slice-entity-collections.ts`, `app-store.ts`, types — runbooks, alertRules, scheduledJobs (Zustand), agentGroups, models, skills |
| A8 | Default-disable `workflows` + `integrations` flags | `feature-flags.ts` until M2/M3 ready |
| A9 | Rename export copy to honest scope | `data-management/backup.ts` — “local workflows & preferences” |
| A10 | CI string-ban on deleted claim phrases | knip/eslint custom or script in `scripts/` |
| A11 | Remove Assistant from dashboard + sessions list | `page.tsx`, `sessions/page.tsx` |
| A12 | Remove global JSON dropzone | `app-shell.tsx` / providers — import only Automation/Settings |
| A13 | Document cut list in CONTRIBUTING | “do not reintroduce dead entities” |

### 6.2 Workstream B — Strangler scaffolding (R1, R4, R5)

| ID | Task | Notes |
|----|------|-------|
| B1 | Create `src/modules/*` + public `index.ts` contracts | Path alias `@/modules/...` |
| B2 | `jules-bridge` facade | Re-export `src/lib/jules-api.ts`; new code imports facade only |
| B3 | ADR-001: Prisma = sole workflow engine | Deprecate `execute-run-workflow.ts` |
| B4 | ADR-002: browser key vs server vault | Personal UI vs automation identity |
| B5 | Zod/OpenAPI pack | `/api/inbox`, `/api/automation`, `/api/webhooks/*` |
| B6 | Activate Team invite (≤20) | Reuse Prisma `Team` / `TeamMember`; minimal admin UI |
| B7 | Normalize integration auth to team membership | `integrations/api-helpers.ts` |
| B8 | Module dependency lint | Forbid `app → lib/store` for new inbox code |

### 6.3 Workstream C — First-run & shell (R2, R3)

| ID | Task | Notes |
|----|------|-------|
| C1 | `/setup` first-run — Jules API key only | Split from Settings junk drawer |
| C2 | Shell v2 nav | Inbox \| New \| Automation* \| Triggers* \| Settings |
| C3 | Command palette v2 | Nav + ops (jump NeedsYou, approve focused) |
| C4 | Ops-dense visual density | Less nested cards; utilitarian, not template dashboard |
| C5 | Settings IA split | Account / Jules key / Data / Appearance / Danger |
| C6 | Mobile bottom nav align to Inbox/New/Settings | `mobile-nav.tsx` |

### 6.4 Workstream D — Inbox v1 (R2, R6, R7)

| ID | Task | Notes |
|----|------|-------|
| D1 | Route `/inbox`; redirect `/` → `/inbox` | Flag dual-run with `/sessions` week 1–2 |
| D2 | Columns NeedsYou \| Running \| Review \| Done | Map Jules states explicitly |
| D3 | List + kanban toggle; URL-backed filters | Shareable views |
| D4 | Default sort | NeedsYou aging DESC → Failed → Running stale |
| D5 | Two chips only | Needs reply count, Failed count |
| D6 | Full-row click + hover actions | Reply / Open / Open Jules |
| D7 | Bulk reply on **visible selection** | Not silent “all loaded” |
| D8 | Empty / error / skeleton to bar | Match audit H2/H3 spirit |
| D9 | Instrument events | `inbox_view`, `session_opened`, `bulk_reply` → telemetry |
| D10 | Repo group as optional saved view | Not a primary mode until URL-backed |
| D11 | Prefetch detail on row hover | React Query |
| D12 | Virtualize at >100 cards | `@tanstack/react-virtual` already present |

### 6.5 Workstream E — Data plane foundation (R6, R7)

| ID | Task | Notes |
|----|------|-------|
| E1 | Prisma: `JulesSessionSnapshot`, `SessionStateTransition`, `OperatorEvent`, `IngestCursor` | Migrations |
| E2 | Sync worker/script | Incremental Jules list → snapshots; respect 429 |
| E3 | Materialized inbox card projection | Fast home without hammering Jules |
| E4 | Feature columns | `minutes_waiting`, `last_agent_question`, `has_pr`, `fail_reason_raw` |
| E5 | Retention defaults | Raw activities 30d; aggregates 1y |
| E6 | `/settings/data` sync status | Last success, errors, lag |
| E7 | Fixture recorder for Jules payloads | Contract tests offline |
| E8 | Data quality check script | Null updateTime, orphan transitions |

### 6.6 Workstream F — Perf baseline (R8)

| ID | Task | Notes |
|----|------|-------|
| F1 | Baseline LCP/INP/poll bytes | Update `perf.budgets.json` |
| F2 | Playwright smoke + axe | `/inbox`, `/setup` |
| F3 | React Query cache policy for cards | staleTime, gcTime documented |
| F4 | Delete old dashboard charts from default path | Vanity → later Analytics |
| F5 | Bundle analysis gate for inbox route | `@next/bundle-analyzer` |

### Month 1 milestones

| When | Ship | Demo |
|------|------|------|
| End W2 | Trust Cut | README/UI honest; `/setup` works |
| End W4 | Inbox Alpha | Home is NeedsYou; sync worker live |

---

## 7. MONTH 2 — Session ops SOTA + durable automation + first trigger (Weeks 5–8)

**Theme:** Unblock + automate  
**Exit:** Unblock p50 < 20s in lab; Slack → Jules → PR deep link; durable run history; polling −40%

### 7.1 Workstream G — Session Ops v2 (R3, R2, R7)

| ID | Task | Notes |
|----|------|-------|
| G1 | Heroes: NeedsFeedback, Failed, PlanApproval, Completed | First viewport = next action |
| G2 | Sticky composer with extracted agent question | “Reply to continue” |
| G3 | Failure summary + Retry / Follow-up / Copy context | Audit H2 |
| G4 | Collapse activity by default | Expand on demand |
| G5 | Fix inert Reply; Debug → overflow | Header declutter |
| G6 | Export/copy/delete → overflow menu | Primary = state action |
| G7 | Optimistic chat + retry queue | Harden race when state moved |
| G8 | One-click plan approve | Clear copy if irreversible |
| G9 | Completed: PR card primary | Diff peek without modal maze |
| G10 | In-product `?` keyboard overlay | Document map |
| G11 | Remove voice input + v1-alpha footer | Noise |
| G12 | Hydration #418 production repro gate | CI |
| G13 | Reply template suggestions from past unblocks | Local only |
| G14 | Mini-timeline cut or demote | Duplicate of artifacts |
| G15 | Rename misleading “Jump” → “Details” or cut modal | Audit M10 |

### 7.2 Workstream H — Durable automation (R4, R1, R6)

| ID | Task | Notes |
|----|------|-------|
| H1 | API workflows CRUD + runs + cancel | `/api/automation/*` |
| H2 | Migrator: Zustand workflows → Prisma | One-shot + UI banner |
| H3 | Remove local runner from prod path | After parity tests |
| H4 | Run history UI | Steps, Jules links, errors |
| H5 | Step types v1 only | `create_session`, `wait_state`, `notify`, `condition` |
| H6 | Condition UI via graph edges | **No raw step IDs** |
| H7 | Autosave only | Remove Save Layout / Save Now dual model |
| H8 | Wire `ScheduledJob` cron → trigger | Reuse Prisma model |
| H9 | Idempotency keys on runs | Trigger fingerprint |
| H10 | Telemetry join runs ↔ Jules outcomes | Warehouse |
| H11 | Dry-run validates graph without Jules | |
| H12 | Worker with `SKIP LOCKED` | Before introducing Redis |

### 7.3 Workstream I — Real integrations (R5, R4, R8)

| ID | Task | Notes |
|----|------|-------|
| I1 | `POST /api/webhooks/slack` | Signature verify |
| I2 | `POST /api/webhooks/github` | Signature verify |
| I3 | `POST /api/webhooks/linear` | Signature verify |
| I4 | Event → `IntegrationEvent` → automation or `createSession` | |
| I5 | Slack mention/slash → session; thread status + inbox deep link | |
| I6 | GitHub label `jules-orchestrator` (coexist with native `jules`) | Document |
| I7 | Linear label/status → session; comment PR URL | |
| I8 | Connect dialog shows real URLs only after routes exist | |
| I9 | Test connection probe button | |
| I10 | Replay protection + rate limits | |
| I11 | Signed fixture e2e | |
| I12 | Secret rotation runbook (docs) | No fake reminder cron yet |
| I13 | Enable integrations feature flag | Three providers only |

### 7.4 Workstream J — Sync & speed (R6, R8, R2)

| ID | Task | Notes |
|----|------|-------|
| J1 | Snapshot store + poll only when active+visible | Replace blind 3s always |
| J2 | SSE `/api/inbox/stream` | Push transitions from worker |
| J3 | Delta sync `updateTime > cursor` | |
| J4 | Prefetch next NeedsYou on hover | |
| J5 | Virtualize + windowing polish | |
| J6 | Async split markdown/diff | session-ops |
| J7 | Measure polling bytes −40% gate | R8 |

### 7.5 Workstream K — Intelligence v1 (R7, R6)

| ID | Task | Notes |
|----|------|-------|
| K1 | Triage score v0 (rules) | waiting_minutes, state, repo weights |
| K2 | Failure taxonomy v0 | deps / tests / permissions / ambiguous / timeout |
| K3 | Stuck detector | Running > N hours no activity |
| K4 | Quota settings (manual) + header scrape if available | Jules plan limits |
| K5 | Opt-in weekly operator digest email | Reuse email transport |
| K6 | Ranking debug panel for Admins | Transparency |

### Month 2 milestones

| When | Ship | Demo |
|------|------|------|
| End W6 | Unblock Beta | Heroes + keyboard |
| End W8 | Trigger One | Slack → Jules → thread PR |

---

## 8. MONTH 3 — Team scale, SOTA polish, data products (Weeks 9–12)

**Theme:** Scale + polish + intelligence  
**Exit:** Dogfood week without Jules web except deep diffs; analytics answers MTTU; budgets green

### 8.1 Workstream L — Team & multi-user (R1, R5, R3)

| ID | Task | Notes |
|----|------|-------|
| L1 | Spaces: repo sets / labels / watches | Inbox filter |
| L2 | Saved team views | |
| L3 | Claim / assign NeedsYou cards | Optimistic presence |
| L4 | Audit log UI | Automation + webhooks + operator actions |
| L5 | Roles Admin / Operator / Viewer | `TeamMember.role` |
| L6 | Per-user server Jules key vault | Automation identity |
| L7 | Security pass | CSP, SSRF, secrets, threat model doc |
| L8 | Team onboarding checklist | Invite → connect key → first webhook |

### 8.2 Workstream M — UX polish marathon (R2, R3, R8)

| ID | Task | Notes |
|----|------|-------|
| M1 | Visual refresh ops-dense | Light/dark; 2–3 `motion-safe` motions only |
| M2 | Mobile swipe actions | Reply / Open Jules |
| M3 | Replace tour with 3-step empty-inbox checklist | |
| M4 | Competitor gap close on NeedsYou column | Bakeoff scorecard |
| M5 | Copy deck: all empty/error/disabled | |
| M6 | WCAG 2.2 AA on inbox + detail + setup | |
| M7 | Perf: inbox FMP < 1.5s; detail < 1s warm | CI budgets |
| M8 | `/sessions` list → alias `/inbox` | Keep `/sessions/[id]` |
| M9 | Assistant: cut or read-only summarize | No live prompt injection from side panel |
| M10 | New-session validation harden | Touched-field only; repo blocker first (audit M3) |

### 8.3 Workstream N — Automation v2 (R4, R5)

| ID | Task | Notes |
|----|------|-------|
| N1 | Parallel group `waitForAll` | Prisma fields exist |
| N2 | Approval step → inbox + Slack button | |
| N3 | 5 starter workflow templates | Linear bug, flaky test, dep bump, bulk waiting, nightly |
| N4 | YAML import/export (versioned) | Git-friendly primary |
| N5 | Dry-run mode in UI | |
| N6 | Cancel + retry from history | |
| N7 | Pre-run time estimate from priors | Telemetry |
| N8 | Delete leftover Zustand workflow UI | If fully migrated |

### 8.4 Workstream O — Data products (R6, R7) — DE load

| ID | Task | Notes |
|----|------|-------|
| O1 | Transform SQL in `telemetry/transforms/` | Documented DAG |
| O2 | In-app Analytics (actionable only) | MTTU, unblock rate, failure mix, workflow health, webhook volume |
| O3 | Repo cohorts + PR merge lag | If GitHub token |
| O4 | Anomaly → Notification + Slack | Failure spike, sync lag, webhook errors |
| O5 | Ranking v2 from claim/skip/open-Jules | Local weight tuner |
| O6 | Similar failures via `tsvector` first | pgvector only if self-host docs allow |
| O7 | Quota burn forecast | Team week |
| O8 | DQ monitors | Schema drift on Jules payloads |
| O9 | Redact secrets in artifacts | Extend `secret-scanning.ts` |
| O10 | Server backup/restore | Integrations metadata + workflows (not theme JSON) |
| O11 | Load test sync @ 5k sessions / 20 users | |
| O12 | `metrics.csv` export | BI escape hatch |
| O13 | Insight cards from notebooks | Prompt length vs fail, etc. |
| O14 | Sync lag SLO dashboard | |

### 8.5 Workstream P — Platform hardening (R8, R1)

| ID | Task | Notes |
|----|------|-------|
| P1 | SSE reconnect + Last-Event-ID tests | |
| P2 | Chaos: Jules 429/5xx → stale cards + banner | |
| P3 | Feature-flag matrix e2e | |
| P4 | Playwright visual snapshots heroes | |
| P5 | Perf budgets fail CI on regression | |
| P6 | Docs: operator manual, self-host, webhooks, threat model | |
| P7 | Knip + dead Prisma path audit | Drop only with migration notes |
| P8 | Dependabot + CI keep green under load | |

### Month 3 milestones

| When | Ship | Demo |
|------|------|------|
| End W10 | Team Ready | Roles, spaces, audit, YAML |
| End W12 | Ops GA | Analytics + budgets + dogfood report |

---

## 9. Cross-cutting filler pools (anti-idle)

Whenever a stream finishes early, pull from here — intentionally oversized.

### FE

- Focus restore, reduced-motion audit, density themes  
- Diff folding, bash output collapse, artifact gallery  
- Command palette bulk/assign actions  
- EN copy extraction for future i18n  
- Component workshop (Ladle/Storybook) for heroes  
- Empty-repo new-session remediation  

### BE

- Outbox for Slack replies  
- Per-team encryption keys  
- Contract tests vs recorded Jules fixtures  
- Audit event for every operator action  
- Webhook consumer idempotency matrix  

### DE

- Funnel tables (created → planning → PR)  
- Repo risk score from historical fail rate  
- Sampling when session list is huge  
- Great-Expectations-style snapshot checks  
- Prompt/failure correlation insight card  

### Time-boxed spikes (2–3 days)

| Spike | Owner | Outcome |
|-------|-------|---------|
| Verify pause/resume/delete vs public Jules REST | R4 | Document supported surface |
| Native `jules` label vs our trigger coexistence | R5 | Doc + product copy |
| pgvector worth requiring for self-host? | R6/R7 | Decision recorded |
| Monthly competitor teardown scorecard | R2/R3 | Close gap list |

---

## 10. Explicit non-goals (3 months)

- Multi-tenant SaaS billing  
- Expanding beyond Slack / GitHub / Linear integrations  
- Runbooks product  
- Replacing Jules VM/runtime  
- Training on customer code  
- Second workflow engine  
- “AI assistant panel everywhere” as a product pillar  

---

## 11. Capacity model

| Item | Count |
|------|-------|
| Numbered epic tasks (A–P streams) | ~150+ |
| Micro-tasks + spikes | ~40+ |
| **Total work items** | **~190+** |
| Engineer-weeks available (8 × 12) | 96 |
| Target throughput | ~2 completed epics/engineer/week with tests + a11y + review |

Backlog is sized to keep seniors occupied with **depth** (perf, a11y, data quality, dogfood) not fake breadth. If velocity is high, pull filler pools and Month-4 candidates below.

---

## 12. Month 4+ parking lot (after GA)

- More providers only after E2E proof pattern  
- Runbooks if tied to automation templates  
- Alert rules with real scheduler (not store stubs)  
- Multi-agent fan-out visualization  
- Optional desktop/tray notifier  
- SSO (SAML) for larger self-host  

---

## 13. Week 1 kickoff checklist (Day 1–5)

| Day | Actions |
|-----|---------|
| D1 | R1: module folders + ADR stubs; R8: honesty CI string bans |
| D2 | R2: `/inbox` scaffold behind flag; R3: extract hero shells from detail |
| D3 | R4: Prisma engine ↔ UI gap doc; R5: webhook routes 501 + contract tests |
| D4 | R6: snapshot tables + first sync script; R7: triage score RFC |
| D5 | Team demo: Trust Cut PR stack; prioritize W2 `/setup` + redirect |

---

## 14. Definition of done (every epic)

1. User-visible behavior or operator-visible metric changed  
2. Unit and/or Playwright coverage for the happy path + one failure  
3. No new false affordance  
4. Feature-flagged if incomplete  
5. Perf/a11y not regressed on touched routes  
6. Cut-list updated if something was deleted  

---

## 15. One-page narrative for the team

**Month 1:** Stop lying. Stand up modules. Ship the inbox. Start syncing Jules into our DB.  
**Month 2:** Make unblock delightful. Make workflows real. Make Slack/GitHub/Linear actually fire.  
**Month 3:** Make it a small-team product: roles, polish, speed, and intelligence that ranks what matters.

Jules remains the factory floor. We become the **control tower**.
