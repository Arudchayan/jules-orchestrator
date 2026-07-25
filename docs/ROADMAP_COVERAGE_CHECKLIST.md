# Roadmap Coverage Checklist

Status legend: DONE | PARTIAL | OPEN

## Month 1

### A Honesty
| ID | Status | Evidence |
|----|--------|----------|
| A1 | DONE | `README.md` describes a self-hosted fleet command center and flags workflows/integrations as unfinished. |
| A2 | DONE | `src/app/workflows/workflow-card.test.tsx` asserts no Simulate button/output remains. |
| A3 | DONE | `src/app/integrations/components/connect-integration-dialog.tsx` shows webhook URLs only for catalog entries backed by real `/api/webhooks/*` routes. |
| A4 | DONE | `src/app/integrations/integration-catalog.ts` only declares Slack, GitHub Actions, and Linear. |
| A5 | DONE | `src/components/app-header.tsx` route metadata is limited to actual top-level app routes, not scheduler/templates/sources/models/skills. |
| A6 | DONE | `src/components/app-sidebar.tsx` no longer links to `/sessions?status=running`. |
| A7 | DONE | Store-only `templates` and `scheduledJobs` were removed from `src/lib/store/app-state-types.ts`, `src/lib/store/app-store.ts`, and `src/lib/store.test.ts`; the dead slice/helper files were deleted. |
| A8 | DONE | `src/lib/feature-flags.ts` built-in disables `workflows` and `integrations`. |
| A9 | DONE | `src/lib/data-management/backup.ts` exports only workflows/theme/debugMode and Settings copy says local workflows/preferences. |
| A10 | DONE | `package.json` wires `npm run inventory:honesty` into `npm run test:all`; focused verification ran `npm run inventory:honesty`. |
| A11 | DONE | `src/app/page.tsx` redirects to `/inbox`; app routes no longer import or render `AssistantPanel` (`rg AssistantPanel src/app` has no matches). |
| A12 | DONE | `src/components/app-shell.tsx` no longer imports or renders `GlobalDropzone` (`rg GlobalDropzone src/components/app-shell.tsx` has no matches). |
| A13 | DONE | `CONTRIBUTING.md` has a cut list forbidding runbooks, alertRules, workflow Simulate, and phantom webhooks. |

### B Strangler scaffolding
| ID | Status | Evidence |
|----|--------|----------|
| B1 | DONE | `src/modules/*/index.ts` public indexes exist for inbox, telemetry, automation, integrations, session-ops, contracts, shell, and jules-bridge. |
| B2 | DONE | `src/modules/inbox/*`, `src/modules/session-ops/*`, and `src/app/inbox/page.tsx` import Jules APIs through `@/modules/jules-bridge`; setup has no direct `@/lib/jules-api` imports. |
| B3 | DONE | `docs/adr/001-prisma-sole-workflow-engine.md` exists and `src/lib/store/execute-run-workflow.ts` is explicitly deprecated. |
| B4 | DONE | `docs/adr/002-browser-key-vs-server-vault.md` documents browser key vs server vault. |
| B5 | DONE | `src/modules/contracts/inbox.ts` covers `/api/inbox/cards` and `/api/inbox/claim`; `src/modules/contracts/openapi.ts` exports an OpenAPI pack for inbox, automation, and Slack/GitHub/Linear webhooks; `src/modules/contracts/contracts.test.ts` verifies it. |
| B6 | DONE | `src/app/settings/team/page.tsx` supports create team + add existing member by email/role; `/api/teams/[id]/members` enforces the 20-member cap; `e2e/team-settings.spec.ts` verifies create + add-member UI. |
| B7 | DONE | `src/lib/integrations/api-helpers.ts` scopes integration reads/writes through user team memberships; `src/lib/integrations/api-helpers.test.ts` verifies list/write/read membership filters. |
| B8 | DONE | `scripts/check-module-boundaries.mjs` fails on `src/app/inbox` or `src/modules/inbox` imports from `@/lib/store`; `package.json` wires `npm run inventory:boundaries` and `test:all`. |

### C First-run & shell
| ID | Status | Evidence |
|----|--------|----------|
| C1 | DONE | `src/app/setup/page.tsx` is a Jules API-key-only first-run surface. |
| C2 | DONE | `src/components/app-sidebar.tsx` shows Inbox and New Session by default, Automation/Triggers only when flags are enabled, and Settings remains in the user menu. |
| C3 | DONE | `src/components/command-menu.tsx` adds Jump to NeedsYou (`/inbox?column=NeedsYou`) and an approve-focused command that navigates to the first awaiting-plan session; `src/components/command-menu.test.tsx` verifies both. |
| C4 | DONE | `src/app/globals.css` defines `ops-dense`/`ops-dense-shell` variables/classes; `src/components/app-shell.tsx` and `src/app/inbox/page.tsx` apply them. |
| C5 | DONE | `src/app/settings/page.tsx` is split into Account, Jules key, Data, Appearance, and Danger tabs. |
| C6 | DONE | `src/components/mobile-nav.tsx` is reduced to Inbox, New, and Settings. |

### D Inbox v1
| ID | Status | Evidence |
|----|--------|----------|
| D1 | DONE | `src/app/inbox/page.tsx` exists and `src/app/page.tsx` redirects `/` to `/inbox`. |
| D2 | DONE | `src/modules/inbox/index.ts` defines NeedsYou, Running, Review, and Done columns. |
| D3 | DONE | `src/app/inbox/page.tsx` implements list/kanban toggles plus URL-backed `view`, `column`, and `repo` filters. |
| D4 | DONE | `src/modules/inbox/index.ts` sorts by NeedsYou aging, then Failed, then stale Running, then Review/Done; `src/modules/inbox/inbox.test.ts` covers the order. |
| D5 | DONE | `src/app/inbox/page.tsx` header chips are Needs reply and Failed. |
| D6 | DONE | `src/app/inbox/page.tsx` rows expose hover/focus Reply, Open, and Open Jules actions with test coverage in `src/app/inbox/page.test.tsx`. |
| D7 | DONE | `src/app/inbox/page.tsx` bulk selection uses `visibleReplyableCards` and "Select visible NeedsYou". |
| D8 | DONE | `src/app/inbox/page.tsx` includes setup empty, empty filter, error, and skeleton states. |
| D9 | DONE | `src/app/api/telemetry/events/route.ts` persists OperatorEvent rows for `inbox_view`, `session_opened`, and `bulk_reply`; `src/app/inbox/page.tsx` emits them. |
| D10 | DONE | `src/modules/inbox/saved-views.ts` encodes `repo`, and `src/app/inbox/page.tsx` provides URL-backed repo groups plus Save repo view. |
| D11 | DONE | `src/app/inbox/page.tsx` prefetches `["session", id]` with React Query on row hover/focus. |
| D12 | DONE | `src/app/inbox/page.tsx` uses `@tanstack/react-virtual` for list rendering when more than 100 cards are visible. |

### E Data plane foundation
| ID | Status | Evidence |
|----|--------|----------|
| E1 | DONE | `prisma/schema.prisma` defines `JulesSessionSnapshot`, `SessionStateTransition`, `OperatorEvent`, and `IngestCursor`. |
| E2 | DONE | `scripts/sync-jules-snapshots.mjs` no-ops without env, fetches Jules sessions with `DATABASE_URL`/`JULES_API_KEY`, upserts snapshots/transitions, updates `IngestCursor`, and backs off on 429. |
| E3 | DONE | `src/app/api/inbox/cards/route.ts` reads `JulesSessionSnapshot`, and `src/app/inbox/page.tsx` loads snapshot cards before falling back to the live Jules catalog. |
| E4 | DONE | `prisma/schema.prisma` snapshot fields include `minutesWaiting`, `lastAgentQuestion`, `hasPr`, and `failReasonRaw`. |
| E5 | DONE | `scripts/telemetry-retention.mjs` applies 30d raw OperatorEvent/SessionStateTransition cleanup and clears stale snapshot `rawJson`; `docs/PERF_BASELINE_M1.md` documents the policy. |
| E6 | DONE | `/api/telemetry/sync-status` returns `lagSeconds`, and `src/app/settings/page.tsx` displays Sync lag. |
| E7 | DONE | `scripts/record-jules-fixtures.mjs` records Jules fixtures; `fixtures/jules/sessions-list.sample.json` and `src/modules/telemetry/jules-fixture-contract.test.ts` cover the contract. |
| E8 | DONE | `scripts/telemetry-dq.mjs` checks null snapshot `updateTime` and orphan `SessionStateTransition` rows. |

### F Perf baseline
| ID | Status | Evidence |
|----|--------|----------|
| F1 | DONE | `perf.budgets.json` and `docs/PERF_BASELINE_M1.md` capture `/inbox` LCP/INP/poll-byte targets and large-list virtualization behavior. |
| F2 | DONE | `e2e/inbox-setup.spec.ts` covers `/inbox`, `/setup`, redirect, and axe serious/critical checks. |
| F3 | DONE | `src/modules/inbox/query-policy.ts` documents `staleTime`/`gcTime`, and `src/app/inbox/page.tsx` applies that policy to snapshot/live inbox card queries. |
| F4 | DONE | `src/app/page.tsx` makes `/inbox` default while old charts live under `src/app/dashboard/page.tsx`. |
| F5 | DONE | `scripts/inbox-bundle-gate.mjs`, `npm run inventory:bundle-inbox`, and `docs/PERF_BASELINE_M1.md` define the inbox route bundle gate. |

## Month 2

### G Session Ops v2
| ID | Status | Evidence |
|----|--------|----------|
| G1 | DONE | `src/modules/session-ops/heroes.tsx` implements NeedsFeedback, Failed, PlanApproval, and Completed heroes. |
| G2 | DONE | `src/app/sessions/[id]/components/chat-input.tsx` is sticky, shows the extracted latest Jules question from `src/app/sessions/[id]/page.tsx`, and stores reply suggestions. |
| G3 | DONE | `src/app/sessions/[id]/components/failure-summary.tsx` exposes Retry, Follow-up composer prefill, and Copy context actions. |
| G4 | DONE | `src/app/sessions/[id]/components/chat-feed.tsx` collapses non-conversation activity events behind a Show activity events control by default. |
| G5 | DONE | `src/app/sessions/[id]/components/session-header.tsx` keeps Reply primary and moves Debug into the overflow menu. |
| G6 | DONE | `src/app/sessions/[id]/components/session-header.tsx` moves Export JSON, Copy Markdown, and Delete into the overflow menu. |
| G7 | DONE | `src/app/sessions/[id]/page.tsx` creates optimistic activities and supports retry after send failure. |
| G8 | DONE | `src/app/sessions/[id]/page.tsx` calls `client.approvePlan` from hero/keyboard/chat actions. |
| G9 | DONE | `src/modules/session-ops/heroes.tsx` makes PR primary and adds a Diff peek action for completed sessions with pull requests. |
| G10 | DONE | `src/modules/session-ops/KeyboardHelpOverlay.tsx` and `keyboard-map.ts` provide the in-product `?` overlay. |
| G11 | DONE | `src/app/sessions/[id]/components/chat-input.tsx` removes voice input and the `v1-alpha` footer. |
| G12 | DONE | `docs/SESSION_HYDRATION_GATE.md` documents the hydration #418 gate and the focused typecheck/unit-test coverage. |
| G13 | DONE | `src/app/sessions/[id]/components/chat-input.tsx` persists localStorage reply templates and suggests the last unblocks. |
| G14 | DONE | `src/app/sessions/[id]/page.tsx` no longer imports or renders `MiniTimeline`; activity is demoted into the chat feed toggle. |
| G15 | DONE | `src/app/sessions/[id]/components/activity-item.tsx` labels the activity action `Details` instead of `Jump`. |

### H Durable automation
| ID | Status | Evidence |
|----|--------|----------|
| H1 | PARTIAL | `/api/automation/workflows/*` supports CRUD/runs/cancel records, but not actual durable step execution. |
| H2 | DONE | `src/app/workflows/page.tsx` shows a migration banner and `src/modules/automation/migrate-local-workflows.ts` normalizes local step types to durable Prisma step types. |
| H3 | DONE | `src/app/workflows/page.tsx` starts workflows through `/api/automation/workflows/[id]/runs` instead of Zustand `runWorkflow`. |
| H4 | PARTIAL | `src/app/automation/runs/page.tsx` lists run records, but lacks step detail, Jules links, and rich errors. |
| H5 | DONE | `src/modules/contracts/automation.ts` restricts durable step types to `create_session`, `wait_state`, `notify`, and `condition`. |
| H6 | DONE | `src/app/workflows/workflow-card.tsx` shows graph branch labels and no longer exposes raw step IDs as the step UI. |
| H7 | DONE | `src/app/workflows/[id]/components/workflow-editor-toolbar.tsx` removes Save Layout/Save Now and presents autosave status only. |
| H8 | DONE | `scripts/run-scheduled-jobs.mjs` claims due `ScheduledJob` rows and creates scheduled durable workflow runs. |
| H9 | DONE | `/api/automation/workflows/[id]/runs` accepts idempotency keys and stores trigger fingerprints in run trigger/context data. |
| H10 | DONE | `src/modules/automation/workflow-run-telemetry.ts` joins workflow runs to Jules sessions, PR URLs, and operator event types. |
| H11 | DONE | `/api/automation/workflows/[id]/dry-run` validates workflow graphs without Jules and `src/app/workflows/page.tsx` exposes Dry run. |
| H12 | DONE | `src/modules/automation/scheduled-worker.ts` and `scripts/run-scheduled-jobs.mjs` use `FOR UPDATE SKIP LOCKED` for scheduled job claims. |

### I Real integrations
| ID | Status | Evidence |
|----|--------|----------|
| I1 | DONE | `src/app/api/webhooks/slack/route.ts` implements POST with Slack signature verification. |
| I2 | DONE | `src/app/api/webhooks/github/route.ts` implements POST with GitHub signature verification. |
| I3 | DONE | `src/app/api/webhooks/linear/route.ts` implements POST with Linear signature verification. |
| I4 | DONE | `src/modules/integrations/handle-ingress.ts` persists `IntegrationEvent`/`OperatorEvent`, and `src/modules/integrations/create-session-from-event.ts` creates local stubs or real Jules sessions behind `USE_JULES_CREATE=true`. |
| I5 | DONE | `src/app/api/webhooks/slack/route.ts` handles app mentions and slash commands, persists ingress, invokes session creation/stub logic, and returns a Slack deep-link response. |
| I6 | DONE | `docs/SECRET_ROTATION.md` and `docs/OPERATOR_MANUAL.md` document `jules-orchestrator` label coexistence with native `jules`; `src/modules/integrations/create-session-from-event.ts` implements the label gate. |
| I7 | DONE | `src/modules/integrations/create-session-from-event.ts` maps Linear labels/statuses to session stubs and comments through the Linear API when `LINEAR_API_KEY` is configured. |
| I8 | DONE | `src/app/integrations/integration-catalog.ts` webhook URLs point only to implemented Slack/GitHub/Linear routes. |
| I9 | DONE | `src/app/api/integrations/[id]/test/route.ts`, `src/app/integrations/components/connect-integration-dialog.tsx`, and `active-integration-card.tsx` implement Test connection via `POST /api/integrations/[id]/test`. |
| I10 | DONE | `src/modules/integrations/replay-protection.ts` adds timestamp skew and nonce replay protection, wired into Slack/GitHub/Linear webhook routes. |
| I11 | DONE | `src/modules/integrations/webhooks-signed-fixtures.test.ts` covers signed Slack/GitHub/Linear fixtures, alongside provider verifier tests. |
| I12 | DONE | `docs/SECRET_ROTATION.md` provides provider-specific secret rotation and Jules server key guidance. |
| I13 | DONE | `src/lib/feature-flags.ts` keeps integrations default-off while supporting `NEXT_PUBLIC_FEATURES_ENABLED`; `docs/OPERATOR_MANUAL.md` documents enabling integrations. |

### J Sync & speed
| ID | Status | Evidence |
|----|--------|----------|
| J1 | DONE | `src/app/sessions/[id]/page.tsx` gates detail/activity polling on page visibility and `JULES_ACTIVE_SESSION_STATES`; `/inbox` reads `/api/inbox/cards` snapshots before live fallback. |
| J2 | DONE | `src/app/api/inbox/stream/route.ts` emits real `SessionStateTransition` SSE events and sync cursor events; `src/modules/inbox/use-inbox-stream.ts` invalidates inbox/session caches. |
| J3 | DONE | `src/modules/telemetry/delta-sync.ts` and `.mjs` expose updateTime cursor helpers, and `scripts/sync-jules-snapshots.mjs` uses them to filter changed sessions and persist the next updateTime cursor. |
| J4 | DONE | `src/app/inbox/page.tsx` prefetches the first visible NeedsYou card and prefetches detail on row hover/focus. |
| J5 | DONE | `src/app/inbox/page.tsx` virtualizes large list and kanban renders with `@tanstack/react-virtual`. |
| J6 | DONE | `src/app/sessions/[id]/page.tsx` and `activity-item.tsx` dynamically split heavy detail/chat/markdown paths. |
| J7 | DONE | `scripts/measure-poll-bytes.mjs` and `docs/POLL_BYTES_M2.md` document the baseline/after methodology and a 76.2% estimated reduction against the -40% target. |

### K Intelligence v1
| ID | Status | Evidence |
|----|--------|----------|
| K1 | DONE | `src/modules/telemetry/triage-score.ts` implements rule-based triage scoring and `src/modules/inbox/index.ts`/`src/app/inbox/page.tsx` sort inbox cards by triage score. |
| K2 | DONE | `src/modules/telemetry/failure-taxonomy.ts` classifies deps/tests/permissions/ambiguous/timeout failures and `src/modules/session-ops/heroes.tsx` shows the taxonomy on FailedHero. |
| K3 | DONE | `src/modules/telemetry/stuck.ts` detects stale running/planning/paused sessions and `src/app/inbox/page.tsx` surfaces the Stuck badge. |
| K4 | DONE | `src/app/settings/page.tsx` adds manual daily and concurrent Jules limits in the Ops tab, while analytics retains quota forecasting. |
| K5 | DONE | `scripts/send-operator-digest.mjs` implements the weekly digest sender and `/settings` Ops stores an opt-in preference. |
| K6 | DONE | `src/app/analytics/page.tsx` includes a Ranking debug panel using `src/modules/telemetry/ranking-v2.ts`. |

## Month 3

### L Team & multi-user
| ID | Status | Evidence |
|----|--------|----------|
| L1 | PARTIAL | `src/modules/shell/team-types.ts` defines a `Space` type, but no repo-set/label/watch inbox UI exists. |
| L2 | PARTIAL | `src/modules/inbox/saved-views.ts` handles local saved views, not saved team views. |
| L3 | PARTIAL | `src/app/api/inbox/claim/route.ts` records claim events, but no visible assign/presence UI exists. |
| L4 | PARTIAL | `src/app/audit/page.tsx` lists ActivityLog/OperatorEvent rows, but automation/webhook/operator audit coverage is incomplete. |
| L5 | PARTIAL | `prisma/schema.prisma` and `/api/teams/[id]/members` support roles, but role enforcement is narrow. |
| L6 | OPEN | Missing: no per-user server Jules key vault. |
| L7 | PARTIAL | `docs/THREAT_MODEL_M3.md`, `next.config.ts`, and redaction utilities exist, but SSRF/secrets/security pass is not complete. |
| L8 | PARTIAL | `docs/OPERATOR_MANUAL.md` names setup/team/webhooks, but no invite -> key -> first webhook onboarding checklist. |

### M UX polish marathon
| ID | Status | Evidence |
|----|--------|----------|
| M1 | PARTIAL | Ops-dense styling exists in inbox/session pages, but no completed visual refresh pass or motion audit. |
| M2 | OPEN | Missing: no mobile swipe Reply/Open Jules actions. |
| M3 | OPEN | Missing: `src/app/sessions/page.tsx` still uses `OnboardingTour`; no 3-step empty-inbox checklist. |
| M4 | OPEN | Missing: no competitor gap-close scorecard for NeedsYou column. |
| M5 | PARTIAL | Many empty/error states exist, but copy deck coverage is not systematic across disabled/error states. |
| M6 | PARTIAL | `e2e/a11y.spec.ts` and inbox/setup axe checks exist, but not WCAG 2.2 AA proof for inbox + detail + setup. |
| M7 | OPEN | Missing: `perf.budgets.json` targets 2.5s/3s LCP, not inbox FMP <1.5s and detail <1s warm. |
| M8 | OPEN | Missing: `/sessions` still renders its own list in `src/app/sessions/page.tsx`, not an alias to `/inbox`. |
| M9 | PARTIAL | `src/app/sessions/[id]/page.tsx` still renders live `AssistantPanel`, not clearly cut or read-only summarize. |
| M10 | DONE | `src/app/sessions/new/hooks/useSessionValidation.ts` validates touched fields and blocks missing repository/branch. |

### N Automation v2
| ID | Status | Evidence |
|----|--------|----------|
| N1 | PARTIAL | `prisma/schema.prisma` has `parallelGroupId`/`waitForAll`, but no durable executor uses them. |
| N2 | OPEN | Missing: no approval step that surfaces in inbox or Slack button. |
| N3 | PARTIAL | `src/modules/automation/templates.ts` defines five metadata-only starter templates. |
| N4 | PARTIAL | `src/modules/automation/workflow-document.ts` serializes versioned JSON with `.yaml` filename; no real YAML UI import/export. |
| N5 | OPEN | Missing: no dry-run mode in automation UI. |
| N6 | PARTIAL | `/api/automation/workflows/[id]/runs/[runId]/cancel` cancels runs, but retry from history is absent. |
| N7 | OPEN | Missing: no pre-run time estimate from priors. |
| N8 | OPEN | Missing: leftover Zustand workflow UI remains in `src/app/workflows/page.tsx`. |

### O Data products
| ID | Status | Evidence |
|----|--------|----------|
| O1 | DONE | `src/modules/telemetry/transforms/` contains SQL transforms for MTTU and inbox funnel. |
| O2 | PARTIAL | `src/app/analytics/page.tsx` shows MTTU/unblock/failure/quota, but not workflow health or webhook volume. |
| O3 | OPEN | Missing: no repo cohorts or PR merge lag analytics. |
| O4 | PARTIAL | `src/modules/telemetry/analytics.ts` detects failure spikes, but no Notification or Slack emission. |
| O5 | PARTIAL | `src/modules/telemetry/ranking-v2.ts` adjusts weights from operator events, but no local tuner UI/integration. |
| O6 | OPEN | Missing: no `tsvector` similar-failure search or pgvector decision. |
| O7 | PARTIAL | `forecastQuotaBurn` exists in `src/modules/telemetry/analytics.ts`, but no team-week quota input/settings. |
| O8 | OPEN | Missing: no data-quality monitors for Jules schema drift. |
| O9 | PARTIAL | `src/lib/integrations/security/secret-scanning.ts` and logger redaction exist, but artifact redaction extension is not proven. |
| O10 | OPEN | Missing: no server backup/restore for integrations metadata + workflows. |
| O11 | OPEN | Missing: no sync load test at 5k sessions / 20 users. |
| O12 | DONE | `src/app/api/analytics/export/route.ts` returns `metrics.csv`. |
| O13 | OPEN | Missing: no notebook-derived insight cards. |
| O14 | OPEN | Missing: no sync lag SLO dashboard. |

### P Platform hardening
| ID | Status | Evidence |
|----|--------|----------|
| P1 | DONE | `src/app/api/inbox/stream/route.test.ts` covers Last-Event-ID duplicate suppression. |
| P2 | PARTIAL | `src/modules/inbox/degrade.ts` builds stale-data banners, but Jules 429/5xx chaos handling is not wired. |
| P3 | PARTIAL | `src/lib/feature-flags.test.ts` exists, but there is no feature-flag matrix e2e. |
| P4 | OPEN | Missing: no Playwright visual snapshots for session heroes. |
| P5 | PARTIAL | `perf.budgets.json` exists, but `.github/workflows/ci.yml` does not fail on perf budget regression. |
| P6 | PARTIAL | `docs/OPERATOR_MANUAL.md` and `docs/THREAT_MODEL_M3.md` exist, but self-host/webhook docs are incomplete. |
| P7 | PARTIAL | `package.json` has `inventory:knip`, but no dead Prisma path audit with migration notes. |
| P8 | PARTIAL | `.github/dependabot.yml` and CI exist, but keep-green-under-load is not proven. |

## §9 Fillers

### FE fillers
| Area | Status | Evidence |
|------|--------|----------|
| FE filler pool | PARTIAL | `src/components/onboarding-tour.tsx`, `src/app/sessions/[id]/components/diff-viewer.tsx`, and `src/components/command-menu.tsx` cover pieces, but no full reduced-motion/density/i18n/Storybook filler sweep. |

### BE fillers
| Area | Status | Evidence |
|------|--------|----------|
| BE filler pool | PARTIAL | Signature fixture tests and audit/event foundations exist, but Slack outbox, per-team encryption keys, Jules recorded fixtures, and idempotency matrix are missing. |

### DE fillers
| Area | Status | Evidence |
|------|--------|----------|
| DE filler pool | PARTIAL | `src/modules/telemetry/transforms/inbox_funnel.sql` and analytics helpers exist, but sampling, Great-Expectations-style checks, repo risk, and prompt/failure correlation are missing. |

## Spikes
| Spike | Status | Evidence |
|-------|--------|----------|
| Verify pause/resume/delete vs public Jules REST | PARTIAL | `src/lib/jules-api.ts` supports session pause/resume/delete calls, but no spike document records supported surface. |
| Native `jules` label vs our trigger coexistence | OPEN | Missing: no doc/product copy for native label coexistence. |
| pgvector worth requiring for self-host? | OPEN | Missing: no pgvector/tsvector decision record. |
| Monthly competitor teardown scorecard | OPEN | Missing: no competitor teardown scorecard artifact. |

## Phase exit gates
| Gate | Status | Evidence |
|------|--------|----------|
| Month 1 exit: No false claims; `/inbox` home; sync snapshots exist; workflows/integrations flagged off | DONE | `docs/M1_EXIT_EVIDENCE.md` records green honesty/boundary/typecheck results, `/` to `/inbox`, default-disabled workflows/integrations, sync behavior, demos, and A-F DONE coverage. |
| Month 2 exit: unblock p50 <20s; Slack -> Jules -> PR deep link; durable run history; polling -40% | PARTIAL | Session heroes, run records, and SSE exist, but no lab metric, Slack-to-Jules execution, PR thread, or polling-byte gate. |
| Month 3 exit: dogfood without Jules web; analytics answers MTTU; budgets green | PARTIAL | Analytics summary/export exist, but dogfood report and perf-budget green evidence are missing. |
| Definition of done: behavior/metric, tests, no false affordance, flags, perf/a11y, cut-list | PARTIAL | Many unit/e2e checks exist, but this audit shows multiple false/incomplete affordances and unproven perf/a11y gates. |
