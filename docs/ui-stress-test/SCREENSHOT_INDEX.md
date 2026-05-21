# Screenshot index — Jules Orchestrator UI stress test

**Site:** https://jules.arudchayan.com/  
**Date:** 2026-05-21  
**Account:** arudchayan01@gmail.com (authenticated)

| File | URL | View | Notes |
|------|-----|------|-------|
| `00-login.png` | `/login` | Sign-in | Email/password, Sign Up link, forgot password |
| `00-forgot-password.png` | `/forgot-password` | Reset password | Unauthenticated auth flow |
| `01-dashboard-no-api-key.png` | `/` | Dashboard (early) | Setup required empty state before metrics loaded |
| `01-dashboard-setup-required.png` | `/` | Dashboard + command palette | Still shows setup CTA; palette lists workflows/sessions |
| `02-settings-initial.png` | `/settings` | Settings (dark) | Account, password, API key, data, appearance |
| `02-settings-api-key-saved.png` | `/settings` | API key configured | “API Key configured” + Remove |
| `02-settings-light-theme.png` | `/settings` | Light theme | Appearance toggle |
| `03-sessions-api-key-required.png` | `/sessions` | Sessions empty gate | False negative: key saved in Settings |
| `03-sessions-active-filter-tour.png` | `/sessions` | Active filter + Quick Tour step 1 | Onboarding overlay on New Session |
| `03-sessions-active-loaded.png` | `/sessions` | Active sessions list | 12 visible; assistant panel expanded |
| `04-session-detail.png` | `/sessions/11830324098548819721` | Session detail | Running state, assistant, activity, chat input |
| `05-workflows-empty.png` | `/workflows` | Workflows empty | Import/Export/New Workflow |
| `05-workflows-create-form.png` | `/workflows` | Create workflow inline form | Name + description fields |
| `06-integrations-catalog.png` | `/integrations` | Integration catalog | 12 providers by category |
| `07-sessions-new.png` | `/sessions/new` | New session form | Repo picker populated |
| `08-sessions-running-filter-api-key.png` | `/sessions?status=running` | Running filter | API key gate (inconsistent with other session views) |
| `09-workflow-editor.png` | `/workflows/7d402937-49c1-4e46-a45d-57b6a65d96eb` | React Flow editor | Start node, zoom controls, Save |
| `10-command-palette.png` | `/` | Command menu (Ctrl+K) | Navigation + theme + recent sessions |

**Not captured (blocked or skipped):** Integration connect dialogs after navigation race (`pointer-events: none` on cards); destructive actions (Delete session/workflow, Clear All Data, Sign Out).
