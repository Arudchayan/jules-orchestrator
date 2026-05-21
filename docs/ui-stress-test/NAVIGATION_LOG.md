# Navigation log — live UI stress test

## Auth

1. `/login` — filled credentials → **Sign In** → redirected to `/`
2. `/forgot-password` — viewed reset form (logged out context via direct URL)

## Configuration

3. `/settings` — entered Jules API key → **Save API Key** → validated → “API Key configured”
4. `/settings` — toggled **Light** appearance theme

## Primary routes (sidebar)

| Step | URL | Actions |
|------|-----|---------|
| Dashboard | `/` | Viewed setup empty state; opened command palette (Ctrl+K) |
| Sessions | `/sessions` | Filters: All, **Active**, Completed; skipped Quick Tour; opened session row |
| Running | `/sessions?status=running` | Showed API key required (regression) |
| New session | `/sessions/new` | Viewed form + repository list |
| Session detail | `/sessions/11830324098548819721` | Pause/Debug/Export/Assistant/Diff buttons present |
| Workflows | `/workflows` | **New Workflow** → created “UI Stress Test Workflow” |
| Workflow editor | `/workflows/7d402937-49c1-4e46-a45d-57b6a65d96eb` | **Open visual editor**, **Add Step** (canvas) |
| Integrations | `/integrations` | Opened Slack/Discord connect dialogs (screenshot missed on re-nav) |
| Settings | `/settings` | API key, theme, export/import controls |

## Controls exercised

- Sidebar links (all sections)
- Theme toggle (header + settings + command palette)
- Session filter chips (All / Active / Completed / Failed / Group by repo)
- Quick Tour: Skip tour
- Command palette: Ctrl+K on dashboard
- Workflow: Import, New Workflow, Create, Open visual editor
- Integration cards: Slack, Discord (modal)
- Assistant panel toggle on sessions
- Breadcrumb navigation

## Anomalies observed

| Severity | Issue |
|----------|-------|
| P0 | After API key saved in Settings, `/sessions` and `/sessions?status=running` sometimes show **“API key required”** until user clicks **Active** filter (or waits); dashboard can still show **Configure API Key** while command palette lists live sessions |
| P1 | Settings **Account** block shows duplicate email lines |
| P1 | User menu label alternates **“Account”** vs full email (inconsistent truncation) |
| P2 | Integration cards intermittently `pointer-events: none` during modal transitions |
| P2 | Quick Tour step 1 anchors to New Session while list empty on first paint |

## Pages in codebase not reached

- `/update-password` (requires auth reset token)
- Sign Up flow (not opened to avoid account side effects)
