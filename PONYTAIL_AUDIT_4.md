# Ponytail Audit 4 — jules-orchestrator

shrink: perf-snapshot.mjs versioned-schema JSON machine regex-parsing bench/autocannon/unit output that nothing stores, diffs, or gates on. Keep only meta + .next size block (~60 lines); drop ci.yml step. [scripts/perf-snapshot.mjs]

delete: vercel-build-diagnostics.mjs tree-walks .next printing top-10-largest tables on every npm run build. Keep only the ~8-line VERCEL cache prune inline. [scripts/vercel-build-diagnostics.mjs]

delete: sync-jules-snapshots.mjs mergeSnapshot/helpers near-copy of modules/telemetry/sync-sessions.ts. Export shared pure logic from one module like delta-sync.mjs already does. [scripts/sync-jules-snapshots.mjs]

delete: integrations/utils.ts dead exports verifyHmacSignature, generateWebhookSecret, parseErrorLogs, buildAutoFixPrompt, formatDuration, truncate — zero callers outside own tests; importers use only redactSecrets/calculateBackoff. Delete + their test describes. [src/lib/integrations/utils.ts]

shrink: sessions/new triple type-mirroring (FormState/SourcesState/BranchesState re-declared in SessionConfig then again in 5 children) and prop-forwarding layer. Infer from hook return types (ReturnType<typeof useSessionSources>). [src/app/sessions/new/components/SessionConfig.tsx]

yagni: unreachable workflow step types parallel/retry/agent_group plus approvers/timeoutMinutes/autoApprove config — contract schema permits only 5 types, UI offers those 5; executeAgentGroupStep unconditionally throws. Delete; zod contract already blocks them. [src/lib/workflow-engine/step-runner.ts]

delete: loc-inventory.mjs hand-rolled recursive line counter, manual-only, never wired anywhere. npx cloc ad hoc, or nothing. [scripts/loc-inventory.mjs]

native: perf-ping.mjs autocannon against /api/ping returning {ok:true}, reachable only via snapshot flags. None; e2e already proves server boots. Frees autocannon devDep. [scripts/perf-ping.mjs]

delete: ban-false-claims.mjs greps for two hardcoded phrases and fails CI if found. Don't write the false claim; PR checklist line. [scripts/ban-false-claims.mjs]

delete: validateUrlSafety + stripIPv6Brackets + isLocalHost (~81 lines) — safeFetch does its own protocol/host/IP validation; boolean variant has zero production callers. Nothing. [src/lib/security.ts]

delete: user-flows-web-vitals.spec.ts tests __JO_WEB_VITALS__ reporter that no longer exists anywhere in src/. None, or reintroduce the reporter if vitals matter. [e2e/user-flows-web-vitals.spec.ts]

yagni: env.ts ~21 never-read server vars (VERCEL_TOKEN, SENTRY_*, SMTP_*, JIRA_*, DATADOG_*, SNYK_*, RAILWAY_TOKEN, RENDER_API_KEY...) each costing schema+runtimeEnv lines. Re-add per var when its feature lands. [src/env.ts]

shrink: check-module-boundaries.mjs bespoke script enforcing ONE forbidden import in TWO dirs. eslint no-restricted-imports, which already runs in CI before it. [scripts/check-module-boundaries.mjs]

delete: workflow-document.ts serialize/deserialize/workflowDocumentFileName — zero runtime callers (self + test only); filename emits .yaml around JSON content. Nothing. [src/modules/automation/workflow-document.ts]

delete: load-test-sync.mjs default mode prints a JSON description of a load-test plan; --dry-run=false fires 20 one-shot fetches. A paragraph in docs/OPERATOR_MANUAL.md. [scripts/load-test-sync.mjs]

delete: feature-flags-matrix.spec.ts single mocked smoke test duplicated by app.spec/inbox-setup.spec. Fold assertion into app.spec.ts if wanted. [e2e/feature-flags-matrix.spec.ts]

yagni: inbox-bundle-gate.mjs bundle budget gate wired nowhere that exits 0 "skipped" without artifacts — can never fail. Delete; enforce inside perf-snapshot if budgets matter. [scripts/inbox-bundle-gate.mjs]

stdlib: providers.tsx hand-rolled ThemeController reimplements theme application/system-preference listening. next-themes ThemeProvider. [src/components/providers.tsx]

yagni: LazyLoad IntersectionObserver component with placeholder/rootMargin options — one caller that overrides rootMargin to "0px". Inline observer or next/dynamic loading:. [src/components/lazy-load.tsx]

delete: misc dead exports: DropdownMenuSubTrigger/SubContent, SESSION_OPS_MODULE/SessionHero, AutomationSummary, IntegrationSummary, Space/TeamRole, TelemetrySnapshot, useFlowHistory.clearHistory/history, RATE_LIMITS.auth, resetRateLimit, ApiErrorResponse, CreateIntegrationInput/UpdateIntegrationInput, constants.ts refetch/page-size trio, jules-bridge.test.ts importing nonexistent ./index. Nothing. [src/components/ui/dropdown-menu.tsx, src/lib/api-error-handler.ts, src/lib/rate-limit.ts, src/modules/*/index.ts, src/hooks/use-flow-history.ts, src/lib/constants.ts]

merge: inbox mapSessionToColumn/timestampForSession/repoLabelForSource duplicated in telemetry project-inbox-card/analytics. One shared mapping module. [src/modules/inbox/index.ts, src/modules/telemetry/project-inbox-card.ts]

yagni: contracts webhook/inbox schemas (WebhookEventTypeSchema, InboxCardSchema, IntegrationWebhookIngressSchema...) parsed only by their own tests; claim route re-declares identical schema locally. Delete; keep enforced automation contracts. [src/modules/contracts/webhooks.ts]

yagni: use-global-now.ts module-level pub/sub singleton with refcounted interval serving one component's seconds tick. useState + setInterval in RateLimitCooldown. [src/hooks/use-global-now.ts]

yagni: client-logger.ts second logger API claiming to avoid pino in browser bundles while workflows/page imports both loggers anyway via data-management. Standardize on one logger path. [src/lib/client-logger.ts]

shrink: email notification channel is a stub ("Would send email:") threaded through channel unions in 3 type files with no mail transport installed. Remove "email" from unions, collapse service to notify(). [src/lib/integrations/notifications.ts]

delete: sidebar-layout.spec.ts third coverage of one layout property already asserted in app.spec.ts and ui-smoke.spec.ts. Existing specs. [e2e/sidebar-layout.spec.ts]

delete: i18n/messages.json — 6 English strings, zero imports of @/i18n anywhere, no i18n framework installed. Reinstate when a second locale arrives. [src/i18n/messages.json]

shrink: two divergent Workflow/WorkflowStep type systems bridged by alias cases, plus cycle detection twice (cycle-detector.ts vs workflow-graph-validator.ts findCycle, which also returns the path). One canonical type module; reuse validator for store guard. [src/lib/store/types.ts, src/lib/workflow-engine.cycle-detector.ts]

shrink: two overlapping secret-redaction regex banks (redactSecrets vs redactArtifactSecrets) with different tokens, neither integration-specific. One pattern bank, two replacement tokens. [src/lib/integrations/utils.ts, src/lib/integrations/security/secret-scanning.ts]

native: useSessionValidation is a pure function wearing hook clothing (zero hooks inside), called twice with an 11-field param object. Export plain validateSession(values): Errors. [src/app/sessions/new/hooks/useSessionValidation.ts]

native: js-cookie used by exactly one file for get/set/remove of a single cookie. ~12-line document.cookie helper; drops js-cookie + @types/js-cookie. [src/lib/jules-api.ts]

delete: pino-pretty prod dependency — zero references outside package.json; logger.ts explicitly runs no transport. Remove from package.json. [package.json]

net: -1700 lines, -3 deps possible.
