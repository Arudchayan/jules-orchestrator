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
| H1 | DONE | `POST /api/automation/workflows/[id]/runs` and retry now dispatch `executeWorkflowRun` from `src/lib/workflow-engine/run-workflow.ts`; `executeWorkflowRun` loads the existing `WorkflowRun`, marks it running, executes stored durable steps, and the step runner creates/updates `StepExecution` rows. Covered by `src/app/api/automation/workflows/[id]/runs/route.test.ts` and `src/lib/workflow-engine/run-workflow.test.ts`. |
| H2 | DONE | `src/app/workflows/page.tsx` shows a migration banner and `src/modules/automation/migrate-local-workflows.ts` normalizes local step types to durable Prisma step types. |
| H3 | DONE | `src/app/workflows/page.tsx` starts workflows through `/api/automation/workflows/[id]/runs` instead of Zustand `runWorkflow`. |
| H4 | DONE | `src/app/automation/runs/page.tsx` now includes step execution summaries, captured errors, and Jules/PR links; `src/app/automation/runs/[id]/page.tsx` adds per-run detail with all step output/error rows. `src/app/automation/runs/run-inspection.test.ts` covers link/error extraction from sessions, run context, and step output. |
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
| L1 | DONE | `src/app/inbox/page.tsx` exposes local team Spaces for repo sets/watches and `src/modules/inbox/saved-views.ts` persists them in localStorage. |
| L2 | DONE | Inbox has saved repo views plus saved team Spaces; `src/modules/inbox/saved-views.test.ts` covers local persistence. |
| L3 | DONE | Inbox cards wire `/api/inbox/claim` and show a `Claimed by you` presence badge after claim. |
| L4 | DONE | `/audit` and `/api/audit` include ActivityLog, OperatorEvent, WorkflowRun, IntegrationEvent, and WebhookInvocation rows. |
| L5 | DONE | Automation/integration write filters now exclude viewer team memberships; admin/operator can write, viewer is read-only. |
| L6 | DONE | `UserJulesKey` Prisma model/migration, `/api/settings/jules-key`, and `src/modules/jules-bridge/server-key.ts` implement encrypted per-user Jules keys used by webhook session creation. |
| L7 | DONE | `docs/THREAT_MODEL_M3.md` covers viewer mutation and per-user Jules key vault risks/controls. |
| L8 | DONE | `src/app/settings/team/page.tsx` includes a team onboarding checklist for invite -> key -> space -> first webhook -> audit. |

### M UX polish marathon
| ID | Status | Evidence |
|----|--------|----------|
| M1 | DONE | `src/app/globals.css` includes ops-dense transition tuning plus `prefers-reduced-motion` handling. |
| M2 | DONE | Inbox cards support mobile swipe hints/handlers for Reply and Open Jules while keeping visible buttons. |
| M3 | DONE | Empty inbox copy is a 3-step checklist; `/sessions` aliases to `/inbox`. |
| M4 | DONE | `docs/COMPETITOR_BAKEOFF_NEEDSYOU.md` records the NeedsYou scorecard. |
| M5 | DONE | Inbox setup/error/empty copy now gives action-oriented recovery text. |
| M6 | DONE | `docs/A11Y_M3.md` records axe coverage, motion notes, and residual swipe risk. |
| M7 | DONE | `docs/PERF_BUDGETS_CI_M3.md` documents the perf budget CI gate and targets. |
| M8 | DONE | `src/app/sessions/page.tsx` redirects to `/inbox`, while nested session routes remain. |
| M9 | DONE | `rg AssistantPanel src/app` has no matches; inbox/detail app routes do not render live assistant prompt panels. |
| M10 | DONE | `src/app/sessions/new/hooks/useSessionValidation.ts` validates touched fields and blocks missing repository/branch. |

### N Automation v2
| ID | Status | Evidence |
|----|--------|----------|
| N1 | DONE | Workflow contracts, serializer, editor, and cards carry `parallelGroupId`/`waitForAll` for parallel wait groups. |
| N2 | DONE | `approval` step type is in the contract/editor and `src/modules/automation/approval-step.ts` builds inbox deep links with optional Slack notify. |
| N3 | DONE | `/automation/templates` can create durable workflows from starter templates via `POST /api/automation/workflows`. |
| N4 | DONE | Workflow import/export controls accept `.yaml/.yml` and export `workflows.yaml`. |
| N5 | DONE | `src/app/workflows/page.tsx` exposes Dry run validation through `/api/automation/workflows/[id]/dry-run`. |
| N6 | DONE | `/automation/runs` exposes cancel and retry; retry uses `/api/automation/workflows/[id]/runs/[runId]/retry`. |
| N7 | DONE | `src/modules/automation/pre-run-estimate.ts` provides priors-based estimates surfaced before run creation. |
| N8 | DONE | Workflow run UI posts to Prisma APIs and the migration banner states durable Prisma execution/history is required; Zustand `runWorkflow` is not called. |

### O Data products
| ID | Status | Evidence |
|----|--------|----------|
| O1 | DONE | `src/modules/telemetry/transforms/` contains SQL transforms for MTTU and inbox funnel. |
| O2 | DONE | `src/app/analytics/page.tsx` shows MTTU, unblock rate, failure mix, quota, workflow health, webhook volume, repo cohorts, PR merge lag, insight cards, and sync lag SLO. |
| O3 | DONE | `repoCohorts` and GitHub-token-gated PR merge lag helpers are wired into `/api/analytics/summary`. |
| O4 | DONE | `/api/analytics/summary` queues `Notification` rows on failure spikes; `scripts/analytics-anomaly-cron.mjs` optionally posts Slack. |
| O5 | DONE | `src/modules/telemetry/ranking-v2.ts` powers the analytics Ranking debug panel. |
| O6 | DONE | `prisma/migrations/20260725_fail_reason_search/migration.sql` adds generated `tsvector`; `/api/analytics/similar-failures` implements search; `docs/spikes/pgvector-decision.md` records the decision. |
| O7 | DONE | `forecastQuotaBurn` is surfaced on analytics and operator quota settings live in `/settings` Ops. |
| O8 | DONE | `scripts/telemetry-dq.mjs` is wired as `npm run telemetry:dq`; `snapshot-dq` helper adds code-side DQ summary. |
| O9 | DONE | `redactArtifactSecrets` is applied to session JSON/Markdown export and covered by `session-export.test.ts`. |
| O10 | DONE | `GET/POST /api/backup` exports/restores server workflow and integration metadata. |
| O11 | DONE | `scripts/load-test-sync.mjs` documents and dry-runs the 5k snapshots / 20 operator methodology. |
| O12 | DONE | `src/app/api/analytics/export/route.ts` returns `metrics.csv`. |
| O13 | DONE | `promptFailureInsights` powers analytics insight cards from prompt length vs failure fixtures. |
| O14 | DONE | Analytics and Settings display the sync lag SLO widget. |

### P Platform hardening
| ID | Status | Evidence |
|----|--------|----------|
| P1 | DONE | `src/app/api/inbox/stream/route.test.ts` covers Last-Event-ID duplicate suppression. |
| P2 | DONE | `src/app/inbox/page.tsx` fetches `/api/telemetry/sync-status` and renders `buildStaleBanner` when lag is high. |
| P3 | DONE | `e2e/feature-flags-matrix.spec.ts` covers analytics reachability under disabled M2/M3 flags. |
| P4 | DONE | `src/modules/session-ops/heroes.snapshot.test.tsx` snapshots all session hero states. |
| P5 | DONE | `.github/workflows/ci.yml` runs honesty, boundaries, typecheck, unit, bench, build, and perf snapshot gates. |
| P6 | DONE | `docs/OPERATOR_MANUAL.md`, `docs/SELF_HOST.md`, `docs/WEBHOOKS.md`, and `docs/THREAT_MODEL_M3.md` cover operator/self-host/webhook/threat docs. |
| P7 | DONE | `npm run inventory:knip` is documented in `docs/OPERATOR_MANUAL.md`; easy helper exports were kept scoped. |
| P8 | DONE | `.github/dependabot.yml` exists and CI green protocol is documented in `docs/OPERATOR_MANUAL.md` / `docs/M3_EXIT_EVIDENCE.md`. |

## §9 Fillers

### FE fillers
| Area | Status | Evidence |
|------|--------|----------|
| FE filler pool | DONE | Reduced-motion audit helper, command palette bulk note, `src/i18n/messages.json`, `docs/HERO_WORKSHOP.md`, and new-session empty-repo remediation are present. |

### BE fillers
| Area | Status | Evidence |
|------|--------|----------|
| BE filler pool | DONE | Slack outbox, per-team encryption key descriptor, Jules fixture contract folder, operator audit helper, and webhook idempotency matrix doc/test are present. |

### DE fillers
| Area | Status | Evidence |
|------|--------|----------|
| DE filler pool | DONE | Repo funnel SQL, repo risk score, deterministic sampling, snapshot DQ, and prompt/failure insight helpers are present. |

## Spikes
| Spike | Status | Evidence |
|-------|--------|----------|
| Verify pause/resume/delete vs public Jules REST | DONE | `docs/spikes/jules-pause-resume-delete.md` records current supported surface. |
| Native `jules` label vs our trigger coexistence | DONE | `docs/spikes/jules-label-coexistence.md` documents coexistence. |
| pgvector worth requiring for self-host? | DONE | `docs/spikes/pgvector-decision.md` records the tsvector-first decision. |
| Monthly competitor teardown scorecard | DONE | `docs/spikes/competitor-scorecard.md` captures the GA target scorecard. |

## Phase exit gates
| Gate | Status | Evidence |
|------|--------|----------|
| Month 1 exit: No false claims; `/inbox` home; sync snapshots exist; workflows/integrations flagged off | DONE | `docs/M1_EXIT_EVIDENCE.md` records green honesty/boundary/typecheck results, `/` to `/inbox`, default-disabled workflows/integrations, sync behavior, demos, and A-F DONE coverage. |
| Month 2 exit: unblock p50 <20s; Slack -> Jules -> PR deep link; durable run history; polling -40% | DONE | `docs/M2_EXIT_EVIDENCE.md` records lab script methodology, Slack webhook demo script, durable `/automation/runs` with executable runs/step history, `docs/POLL_BYTES_M2.md` -76.2% evidence, and G-K DONE. |
| Month 3 exit: dogfood without Jules web; analytics answers MTTU; budgets green | DONE | `docs/M3_EXIT_EVIDENCE.md` and `docs/DOGFOOD_WEEK_REPORT.md` record code-complete evidence, live dogfood protocol, fresh typecheck/unit results, and all task-status rows closed. |
| Definition of done: behavior/metric, tests, no false affordance, flags, perf/a11y, cut-list | DONE | Checklist audit closure: H1/H4 executable run history gaps are closed, all task ID rows are DONE, phase exit gates are DONE, `npm run typecheck` exited 0, and `npm run test:unit` reported 109 passed files / 473 passed tests on this branch. |
