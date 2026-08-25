# Ponytail Audit #2 — jules-orchestrator

Ranked, biggest cut first. Over-engineering only; correctness/security/perf out of scope. All claims verified by repo-wide grep at audit time.

- yagni: threat-drill gamification subsystem — localStorage quiz ("Commander Rank") whose only output is a cosmetic badge; 4 consumers re-glue loadDrillProgress/computeCommanderRank. Delete drills.ts, threat-drills.tsx, drill-progress.ts, rank-badge blocks in app-header/fleet-scorecard/fleet-security-card/settings. Keep analyzePromptRisk posture core. [src/modules/adversarial/drills.ts, src/app/adversarial/threat-drills.tsx]
- delete: sync-sessions logic duplicated wholesale in a shell script; TS module's only consumers are its own tests while scripts/sync-jules-snapshots.mjs carries the verbatim copy. Delete TS module + test, script stays. [src/modules/telemetry/sync-sessions.ts vs scripts/sync-jules-snapshots.mjs]
- delete: audit page/API rendering two write-never tables (activityLog.create and webhookInvocation.create have 0 occurrences repo-wide). Drop both sources; keep OperatorEvent/WorkflowRun/IntegrationEvent which are written. [src/app/audit/page.tsx, src/app/api/audit/route.ts]
- delete: 26-provider webhook "type universe" dead after slack/discord handler deletion; only NotificationPayload is imported anywhere. Cut everything else. [src/lib/integrations/types.ts]
- delete: SQL "transform" files no code reads or executes; TS implementations already encode the semantics. Move prose to docs/. [src/modules/telemetry/transforms/*.sql]
- shrink: twin dashboard posture cards both fetching /api/adversarial/analysis with duplicated cancelled-fetch/skeleton/rank glue, mounted side-by-side. Merge into one card + one hook. [src/components/fleet-security-card.tsx, src/components/fleet-scorecard.tsx]
- delete: POST /api/adversarial/analysis — zero non-test callers; clients scan locally via analyzePromptRisk. Cut handlePost + SCENARIOS. [src/app/api/adversarial/analysis/route.ts]
- delete: similar-failures API surface with no runtime caller; UI displays the URL as documentation text only. Cut route + module. [src/app/api/analytics/similar-failures/route.ts, src/modules/telemetry/similar-failures.ts]
- delete: test-only utility exports (verifyHmacSignature superseded by modules/integrations/signature.ts, generateWebhookSecret, parseErrorLogs, formatDuration, buildAutoFixPrompt, truncate). Keep redactSecrets + calculateBackoff. [src/lib/integrations/utils.ts]
- yagni: 19 server env vars declared in zod schema + .env.example and dereferenced nowhere (VERCEL_*, SENTRY_*, SMTP_*, JIRA_*, RAILWAY_TOKEN, RENDER_API_KEY, DATADOG_*, SNYK_*); sendEmail ignores SMTP and just logs. Cut until an integration ships. [src/env.ts, .env.example]
- shrink: `let cancelled = false` fetch useEffect copy-pasted 8× next to existing react-query usage. One useSimpleFetch(url) hook. [fleet-security-card.tsx, fleet-scorecard.tsx, adversarial/page.tsx, inbox/page.tsx, settings/team/page.tsx, analytics/page.tsx, audit/page.tsx]
- shrink: identical 13-line resolveRequestUser in 7 automation routes (+ dup dispatchWorkflowRun, resolveWorkflowOwnershipError, terminalStatuses). Hoist into existing modules/automation/api-helpers.ts. [src/app/api/automation/**/route.ts, src/app/api/backup/route.ts]
- delete: validateUrlSafety + private helpers, referenced only by its own test; safeFetch does independent protocol/host/IP checks. [src/lib/security.ts]
- shrink: near-identical team-access helper pairs (ErrorResponse, resolveUserWithTeams, list/write access where, canRead*) across two api-helpers files. One shared lib/team-access.ts. [src/lib/integrations/api-helpers.ts, src/modules/automation/api-helpers.ts]
- shrink: four hand-rolled exponential-backoff-with-jitter loops. One retry(fn, {attempts, baseMs}) util. [lib/integrations/notifications.ts, lib/workflow-engine/step-runner.ts, lib/jules-api.ts, lib/integrations/utils.ts]
- native: dagre (unmaintained since 2018) for a fixed-size top-to-bottom node stack used at 2 call sites. ~10-line vertical layout loop; kills dagre + @types/dagre. [src/app/workflows/[id]/workflow-editor-layout.ts]
- native: js-cookie for 6 get/set/remove calls on one cookie in one file. document.cookie helpers (~12 lines); kills js-cookie + @types/js-cookie. [src/lib/jules-api.ts]
- delete: pino-pretty + @types/pino — zero imports, prod dependencies, logger explicitly refuses transports; drop from knip.json ignores too. [package.json, knip.json, src/lib/logger.ts]
- shrink: react-syntax-highlighter with a 31-entry grammar loader map for a chat activity feed (single consumer chain). Trim to 6 languages or highlight.js common build. [src/components/code-highlighter.tsx]
- delete: workflow/v1 document serializer module imported exclusively by its own test; exports go through lib/data-management JSON. [src/modules/automation/workflow-document.ts]
- delete: session-state exports referenced only by their own test (matchesSessionFilter, compareSessionsForTriage, getSessionFilterCounts, SESSION_FILTER_OPTIONS). Keep getSessionPresentation. [src/lib/session-state.ts]
- shrink: byte-identical parseJsonObject in three layers. Import one (move to src/lib/json.ts for boundary script). [modules/automation/api-helpers.ts, lib/workflow-engine/run-workflow.ts, app/automation/runs/run-inspection.ts]
- delete: telemetry barrel re-exporting ~40 symbols that every consumer deep-imports past anyway, plus zero-ref TELEMETRY_MODULE const. [src/modules/telemetry/index.ts]
- delete: dead exported symbols verified individually — AUTOMATION_MODULE/AutomationSummary, IntegrationSummary, SessionHero, TelemetrySnapshot types, TeamRole/Space aliases, getServerJulesClient, _ChartGradients memo, DropdownMenuSubTrigger/SubContent, ApiErrorResponse, CreateIntegrationInput/UpdateIntegrationInput, AutomationRunRequestSchema + contract aliases, RATE_LIMITS.auth, workflowGraphNextRefs. [various barrels, components/dashboard-charts-client.tsx, ui/dropdown-menu.tsx]
- shrink: single-caller generic hooks use-global-now and use-page-visibility. Inline into RateLimitCooldown.tsx and sessions/[id]/page.tsx. [src/hooks/use-global-now.ts, src/hooks/use-page-visibility.ts]
- stdlib/shrink: truncate re-implemented 5× (one canonical copy itself dead). One shared truncate(text, max) in lib/utils.ts. [app-header.tsx, sessions/[id]/page.tsx, chat-input.tsx, adversarial/index.ts]
- yagni: ReplayStore interface + factory with exactly one implementation that production callers never inject. Inline the Map. [src/modules/integrations/replay-protection.ts]
- native: remark-breaks — cosmetic newline→<br> at a single site. Drop if hard-wrap isn't required. [src/components/markdown-renderer.tsx]
- delete: npm run analyze uses Windows CMD `set` syntax — silently broken on Linux/macOS, leaving @next/bundle-analyzer dead weight. Fix to cross-platform form or drop devDep. [package.json, next.config.ts]
- delete: stale docs referencing already-deleted perf.budgets.json; also wire inventory:bundle-inbox into CI or drop it. [CONTRIBUTING.md, docs/PERF_BUDGETS_CI_M3.md]

Kept deliberately: zustand, @tanstack/react-virtual, recharts, cmdk, lucide-react ^1.x, clsx/tailwind-merge/cva triad, curated shadcn ui/ dir, bench infra wired into CI.

net: -2900 lines, -7 deps possible.
