# Jules Orchestrator UI/UX Audit

Date: 2026-06-16  
Target: https://jules.arudchayan.com  
Viewport coverage: desktop 1440x1000, mobile 390x844  
Scope: local repo route/component inventory plus real deployed frontend interaction with login, navigation, settings, API key setup, dashboard, sessions, new session, workflows, integrations, command menu, and mobile layouts.

## Evidence

- Full run data: [`output/ui-ux-audit-2026-06-16/audit-run.json`](../output/ui-ux-audit-2026-06-16/audit-run.json)
- Targeted API key retest: [`output/ui-ux-audit-2026-06-16/settings-api-retake.json`](../output/ui-ux-audit-2026-06-16/settings-api-retake.json)
- Live sessions/detail run: [`output/ui-ux-audit-2026-06-16/session-detail-audit.json`](../output/ui-ux-audit-2026-06-16/session-detail-audit.json)
- Session detail retake: [`output/ui-ux-audit-2026-06-16/session-detail-retake.json`](../output/ui-ux-audit-2026-06-16/session-detail-retake.json)
- Session state workflow run: [`output/ui-ux-audit-2026-06-16/session-state-workflows.json`](../output/ui-ux-audit-2026-06-16/session-state-workflows.json)
- Desktop contact sheet: [`output/ui-ux-audit-2026-06-16/contact-sheet-desktop.png`](../output/ui-ux-audit-2026-06-16/contact-sheet-desktop.png)
- Mobile/settings contact sheet: [`output/ui-ux-audit-2026-06-16/contact-sheet-mobile-settings.png`](../output/ui-ux-audit-2026-06-16/contact-sheet-mobile-settings.png)
- Main screen recording: [`output/ui-ux-audit-2026-06-16/videos/page@c4f339402834e9d3d2be15ebf1aba1a1.webm`](../output/ui-ux-audit-2026-06-16/videos/page@c4f339402834e9d3d2be15ebf1aba1a1.webm)
- Session-focused screen recording: [`output/ui-ux-audit-2026-06-16/videos/page@3a47e8f7038e43fb7226d52caf43804d.webm`](../output/ui-ux-audit-2026-06-16/videos/page@3a47e8f7038e43fb7226d52caf43804d.webm)
- Session state workflow recording: [`output/ui-ux-audit-2026-06-16/videos/page@076059824e2b7bc4e699e2426201a429.webm`](../output/ui-ux-audit-2026-06-16/videos/page@076059824e2b7bc4e699e2426201a429.webm)
- Screenshot folder: [`output/ui-ux-audit-2026-06-16/screenshots`](../output/ui-ux-audit-2026-06-16/screenshots)

Credentials and API key values were redacted from generated JSON and are not included in this document.

## Executive Summary

Overall quality: 5/10 for real session operations. The app has a coherent shell, but the core workflow is much harder to use than the surface-level route audit suggested. Once live session data is available, users face long dense tables, unclear state filters, failed sessions that bury the failure reason, needs-feedback sessions that do not foreground the action required from the user, and session detail controls that are present but not well explained.

Issue count: 3 high, 11 medium, 5 low.

Top priorities:

1. Fix the settings page action ambiguity around password/API key actions.
2. Redesign failed and needs-feedback session detail pages around the next human action.
3. Redesign Sessions list triage: statuses, filters, row actions, grouping, and priority ordering.
4. Fix Recharts container warnings on the live dashboard and verify chart sizing at first render.
5. Improve new-session validation and disabled action communication.

## Anti-Patterns Verdict

Verdict: partial pass. The interface does not look like a generic marketing AI page; it is utilitarian and task-focused. It does, however, lean heavily on nested cards, dark-mode monotony, repeated small stat cards, and evenly spaced card grids. Those patterns make the product feel more template-like than a mature developer operations tool.

Specific tells:

- Same dark slate surface treatment across almost every screen.
- Multiple nested cards in Settings and Sessions create box-within-box hierarchy noise.
- Integration catalog uses a repeated card grid with tiny icon + label + description, which becomes hard to scan.
- Dashboard metrics are useful, but the page uses the common stat-card + chart-card structure without much domain-specific visual hierarchy.

## Findings

### High Severity

#### H1. Settings actions are ambiguous and easy to target incorrectly

- Location: [`src/app/settings/page.tsx`](../src/app/settings/page.tsx), especially the password and API key blocks.
- Evidence: screenshots `09-settings.png`, `11-settings-api-key.png`, `12-settings-api-key-filled.png`, `30-settings-before-targeted-api-save.png`, `31-settings-after-targeted-api-save.png`; retest JSON `settings-api-retake.json`.
- Category: Usability / Accessibility.
- Description: The settings page stacks several unrelated form actions in one narrow column: `Update Password`, `Save API Key`, `Export Data`, `Import Data`, theme controls, and `Clear All Data`. During automated testing, a broad user-like "save/update/connect" action resolved to the disabled `Update Password` button before `Save API Key`. A human user can visually recover, but keyboard users, automation, and assistive workflows have a higher chance of landing on the wrong action.
- Impact: Setup is the first critical path. If users are trying to connect Jules, the password form is noise and the API key action is not visually dominant enough.
- Recommendation: Split account/security and Jules connection into separate settings sections or tabs. Make the API key setup a focused first-run panel with one primary action. Use more specific button labels such as `Validate and Save Jules API Key`.
- Suggested command: `/distill` for settings hierarchy, then `/clarify` for action labels.

#### H2. Failed sessions bury the failure reason and offer no recovery path

- Location: [`src/app/sessions/[id]/page.tsx`](../src/app/sessions/[id]/page.tsx), [`src/app/sessions/[id]/components/activity-item.tsx`](../src/app/sessions/[id]/components/activity-item.tsx), [`src/app/sessions/[id]/components/session-header.tsx`](../src/app/sessions/[id]/components/session-header.tsx).
- Evidence: screenshots `43-failed-session-detail-after-open.png`, `43-failed-session-after-debug.png`, `43-failed-session-after-changes.png`; workflow log `session-state-workflows.json`, session `/sessions/16039770839964809031`.
- Category: Core workflow / Usability.
- Description: Opening a failed session shows a red `Failed` pill, but the page still leads with generic controls: `Pause`, `Debug`, `Export JSON`, `Copy Markdown`, `Open in Jules`, Assistant quick actions, key event diff chips, and a long timeline. The actual failure message appears as a small red bubble at the bottom of a very long activity feed: `Failed: Jules was unable to complete the task.`
- Impact: This is the worst core workflow. A user clicks a failed task expecting "what failed, why, and what can I do now?" Instead they must scroll and inspect repeated collapsed `Changes` rows. There is no obvious `Retry`, `Create follow-up`, `View failure logs`, or `Open failed step` action.
- Recommendation: Failed session detail should start with a failure summary panel containing the failing step, last error/log, likely cause, and recovery actions. Put `Retry from failure`, `Create follow-up session`, `Open in Jules`, and `Copy failure context` above the timeline. Collapse the timeline below the diagnosis.
- Suggested command: `/distill`, `/clarify`, and `/harden`.

#### H3. Needs-feedback sessions do not make the required human response obvious

- Location: [`src/app/sessions/[id]/page.tsx`](../src/app/sessions/[id]/page.tsx), [`src/app/sessions/[id]/components/chat-input.tsx`](../src/app/sessions/[id]/components/chat-input.tsx), [`src/app/sessions/components/sessions-desktop-table.tsx`](../src/app/sessions/components/sessions-desktop-table.tsx).
- Evidence: screenshot `44-needs-feedback-session-detail-after-open.png`; workflow log `session-state-workflows.json`, session `/sessions/2560371498822277315`.
- Category: Core workflow / Usability.
- Description: A `Needs Feedback` session opens to a large assistant card and one message from Jules. The input exists at the bottom with placeholder `Ask Jules for changes or provide feedback...`, but the page does not clearly say what Jules is asking for, what options the user has, or whether responding will resume the session.
- Impact: The app says "Message waiting for feedback" at list level, but after opening the task the user has to infer the next step from a long message. The primary action should be "respond to unblock this session"; currently it is visually secondary to generic Assistant actions.
- Recommendation: Add an "Action required" panel at the top of needs-feedback sessions with the latest question/request extracted, quick reply actions, and a sticky response composer labelled `Send feedback to continue`. The Sessions list should distinguish "awaiting my answer" from generic active sessions.
- Suggested command: `/onboard`, `/clarify`, and `/distill`.

### Medium Severity

#### M1. Dashboard charts emit sizing warnings after API key setup

- Location: [`src/components/dashboard-charts-client.tsx`](../src/components/dashboard-charts-client.tsx), [`src/components/charts/area-chart.tsx`](../src/components/charts/area-chart.tsx), [`src/components/charts/pie-chart.tsx`](../src/components/charts/pie-chart.tsx).
- Evidence: `settings-api-retake.json` captured two Recharts warnings: width/height `-1`; screenshot `32-dashboard-after-targeted-api-save.png`.
- Category: Performance / Reliability.
- Description: After the API key is saved and the dashboard loads live data, Recharts warns that chart dimensions are invalid. The charts eventually render, but the warning indicates a first-render layout measurement problem.
- Impact: In production this can cause blank charts, flicker, noisy console monitoring, and unreliable screenshot/regression tests.
- Recommendation: Ensure chart parents have stable nonzero dimensions before mounting Recharts. Consider delaying chart render until the container is measured or using a fixed aspect-ratio wrapper.
- Suggested command: `/optimize`.

#### M2. API key setup state changes are not immediate enough

- Location: [`src/app/settings/page.tsx`](../src/app/settings/page.tsx), [`src/app/page.tsx`](../src/app/page.tsx), sessions setup empty state.
- Evidence: first run screenshots `03-dashboard-after-login.png`, `04-dashboard.png`, `05-sessions.png`, `13-settings-after-save.png`; targeted retest `32-dashboard-after-targeted-api-save.png`.
- Category: Usability.
- Description: Initial navigation after login says `No key`; saving the key unlocks the dashboard only when the exact API key control is used. The setup path is technically functional, but the transition from "No key" to "Jules" is easy to miss and there is no obvious confirmation page explaining what changed.
- Impact: Users may think the API key did not persist or that sessions are still unavailable.
- Recommendation: After save, show a persistent success state with next steps and refresh the shell key status immediately. Avoid redirecting before the user sees confirmation.
- Suggested command: `/onboard` and `/clarify`.

#### M3. New-session empty-submit validation disables recovery in a confusing way

- Location: [`src/app/sessions/new/page.tsx`](../src/app/sessions/new/page.tsx), [`src/app/sessions/new/components/TaskDetails.tsx`](../src/app/sessions/new/components/TaskDetails.tsx), [`src/app/sessions/new/components/SubmitButton.tsx`](../src/app/sessions/new/components/SubmitButton.tsx).
- Evidence: screenshots `14-new-session-validation.png`, `15-new-session-empty-submit.png`, `16-new-session-after-template-click.png`.
- Category: Usability / Forms.
- Description: Empty submit reveals validation errors and then disables `Start Session` because `showErrors && !isFormValid`. Users can edit fields, but the primary action changing from active to disabled after a click feels punitive. The repository state also says there are no connected repos, so the user cannot actually complete the form.
- Impact: The form teaches users they did something wrong but gives limited forward motion beyond `Go to Settings`.
- Recommendation: Keep the submit button enabled and re-run validation on submit, or replace it with a clear disabled reason tooltip/message when no repository is available. Put repository connection remediation above title/prompt validation when it is the true blocker.
- Suggested command: `/harden` and `/clarify`.

#### M3b. Repository selection in New Session triggers unrelated prompt validation

- Location: [`src/app/sessions/new/page.tsx`](../src/app/sessions/new/page.tsx), [`src/app/sessions/new/components/SourceSelection.tsx`](../src/app/sessions/new/components/SourceSelection.tsx), [`src/app/sessions/new/components/TaskDetails.tsx`](../src/app/sessions/new/components/TaskDetails.tsx).
- Evidence: screenshots `46-new-session-human-start.png`, `47-new-session-after-repo-click.png`, `48-new-session-filled-no-submit.png`.
- Category: Forms / Core workflow.
- Description: Clicking a repository selected the repo but also surfaced `Prompt is required` even though the user had not submitted the form and was working through fields naturally. The form then shows repository details and branch settings below a red prompt error, creating the impression that the repo click caused a validation failure.
- Impact: This makes the new-session flow feel brittle. Users may think the app is scolding them before they have reached the prompt field.
- Recommendation: Scope validation to touched fields and submit attempts. Repository selection should only update repository and branch details. Keep prompt validation hidden until prompt blur or final submit.
- Suggested command: `/harden`.

#### M4. Integrations catalog is visually dense and lacks search/filter

- Location: [`src/app/integrations/page.tsx`](../src/app/integrations/page.tsx), [`src/app/integrations/components/available-integrations-section.tsx`](../src/app/integrations/components/available-integrations-section.tsx), [`src/app/integrations/components/select-integration-type-dialog.tsx`](../src/app/integrations/components/select-integration-type-dialog.tsx).
- Evidence: screenshots `08-integrations.png`, `19-integrations-interactions.png`, `20-integrations-connect-dialog.png`, `28-mobile-integrations.png`.
- Category: Usability / Information architecture.
- Description: The integrations page presents many services as similar cards. The add-integration dialog repeats the same choices in a constrained two-column grid with small text.
- Impact: Users scanning for Slack, GitHub Actions, or security tools must visually parse the whole grid. Mobile users face a long stacked list.
- Recommendation: Add search, category tabs, and "recommended/common" grouping. In the dialog, use a one-column command-style list with search rather than a tiny card grid.
- Suggested command: `/distill`.

#### M5. Fixed mobile nav consumes space on long forms and dense screens

- Location: [`src/components/mobile-nav.tsx`](../src/components/mobile-nav.tsx).
- Evidence: screenshots `25-mobile-sessions.png`, `26-mobile-new-session.png`, `27-mobile-workflows.png`, `29-mobile-settings.png`.
- Category: Responsive design.
- Description: The bottom nav is fixed and visually strong. Long forms and dense pages do not consistently show enough bottom breathing room in screenshots, especially Settings and New Session.
- Impact: Final actions near the bottom can feel cramped or partially obscured, and users may hesitate before tapping controls close to the nav.
- Recommendation: Add a shared mobile bottom-safe-area spacer to the main content shell and test every mobile route at 390x844 and 360x740.
- Suggested command: `/adapt`.

#### M6. Mobile page headers repeat category/title text

- Location: app shell/page header composition.
- Evidence: mobile text captures show `DELIVERY Sessions DELIVERY Sessions`, `DELIVERY Workflows AUTOMATION Workflows`, and `CONFIGURATION Settings Settings`.
- Category: UX writing / Responsive design.
- Description: Mobile pages often show both shell breadcrumb/category text and page-local heading text with nearly identical content.
- Impact: Redundant text takes scarce mobile space and makes the screens feel noisier than necessary.
- Recommendation: On mobile, choose either shell context or page heading, not both. Keep the more actionable heading near the content.
- Suggested command: `/clarify` and `/distill`.

#### M7. Command menu result after typing is surprising

- Location: [`src/components/command-menu.tsx`](../src/components/command-menu.tsx).
- Evidence: screenshots `21-command-menu.png`, `22-command-menu-open.png`, `23-command-menu-search-settings.png`; run output shows URL changed to `/sessions` after typing `settings`.
- Category: Keyboard navigation / Usability.
- Description: The command menu opened from dashboard, then typing `settings` resulted in navigation to Sessions in the captured run. This may be an automation artifact from focused command items, but it is worth verifying manually because command menus should not navigate until explicit selection.
- Impact: Unexpected navigation breaks trust in keyboard workflows.
- Recommendation: Verify keyboard event handling for `Ctrl+K`, typeahead, and selected item activation. Ensure plain typing cannot trigger navigation without Enter/click.
- Suggested command: `/harden`.

#### M8. Live sessions list is technically complete but difficult to scan like a human

- Location: [`src/app/sessions/page.tsx`](../src/app/sessions/page.tsx), [`src/app/sessions/components/sessions-desktop-table.tsx`](../src/app/sessions/components/sessions-desktop-table.tsx), [`src/app/sessions/components/sessions-table-toolbar.tsx`](../src/app/sessions/components/sessions-table-toolbar.tsx).
- Evidence: screenshots `33-live-sessions-list.png`, `33a-live-sessions-active-filter.png`, `33b-live-sessions-grouped.png`.
- Category: Usability / Information architecture.
- Description: After API key setup, the Sessions page loads a very long table with many visually similar rows, repeated titles, tiny status pills, and a small overflow action in the far-right column. Filters and grouping work, but the default state is overwhelming and the row click target is not obvious enough.
- Additional evidence from state walk: `40-sessions-human-start.png`, `41-active-filter.png`, `41-completed-filter.png`, `41-failed-filter.png`, `42-group-by-repo.png`.
- Problem details: The `Active` filter currently shows `Needs Feedback` rows and the stat cards show `ACTIVE 66` and `NEEDS REVIEW 66`, which reads as duplicate or misleading state taxonomy. Group by repo is useful, but it remains a dense table inside each group and still requires scanning tiny actions.
- Impact: A user trying to find the session that needs attention must scan IDs, truncated titles, repo names, status, and timestamps across a dense dark table. The most important sessions are not visually promoted beyond the top stats.
- Recommendation: Add a default "Needs feedback first" or "recent activity" sorting emphasis, make full rows clickable with hover/focus affordance, strengthen status color/shape contrast, and expose common row actions without hiding everything behind a tiny menu.
- Suggested command: `/distill` and `/polish`.

#### M9. Session detail logs a production React hydration error

- Location: [`src/app/sessions/[id]/page.tsx`](../src/app/sessions/[id]/page.tsx) and session detail child components.
- Evidence: `session-detail-audit.json` and `session-detail-retake.json` captured `Minified React error #418` on `/sessions/13964579938180368998`; screenshots `34-session-detail.png` and `39-session-detail-after-10s.png`.
- Category: Reliability / Performance.
- Description: The first session-detail screenshot captured skeleton placeholders, and the 10-second retake rendered the content but logged React hydration error #418. The body text eventually contains the session, so this is not a hard navigation failure, but it indicates server/client HTML mismatch.
- Impact: Hydration mismatches can cause flicker, stale interactivity, broken event binding, and inconsistent UI under production timing.
- Recommendation: Reproduce locally with production build and inspect dynamic text/date/client-only state in the session detail header, assistant panel, activity feed, and timeline. Gate browser-only values until after hydration or ensure server and client render identical initial markup.
- Suggested command: `/harden`.

#### M10. Session detail activity feed hides too much meaning behind repeated collapsed controls

- Location: [`src/app/sessions/[id]/components/activity-item.tsx`](../src/app/sessions/[id]/components/activity-item.tsx), [`src/app/sessions/[id]/components/mini-timeline.tsx`](../src/app/sessions/[id]/components/mini-timeline.tsx), [`src/app/sessions/[id]/components/diff-viewer.tsx`](../src/app/sessions/[id]/components/diff-viewer.tsx).
- Evidence: screenshot `39-session-detail-after-10s.png`.
- Category: Usability.
- Description: The detail page provides a useful key-events strip, but the main feed shows many repeated `Changes` dropdowns and small `Jump` links with little visual differentiation. The first meaningful plan is visible, but later diffs require repetitive expansion.
- Impact: A user reviewing what happened in a completed Jules session must click through many similar collapsed controls instead of seeing a clear narrative of plan, edits, verification, and outputs.
- Recommendation: Group repeated diff events into a single expandable "9 file changes" section with summary metadata. Keep `Jump` as an icon/button with a tooltip or stronger label, and provide an "Expand all changes" action.
- Suggested command: `/distill` and `/clarify`.

#### M11. Detail actions are generic across states, even when they do not fit the task

- Location: [`src/app/sessions/[id]/components/session-header.tsx`](../src/app/sessions/[id]/components/session-header.tsx).
- Evidence: failed, needs-feedback, and completed screenshots `43-failed-session-detail-after-open.png`, `44-needs-feedback-session-detail-after-open.png`, `45-completed-session-detail-after-open.png`.
- Category: Core workflow / Usability.
- Description: Failed, needs-feedback, and completed sessions all present nearly the same header actions: pause/debug/export/copy/open/delete. These are system actions, not user-goal actions. For example, a failed session should emphasize recovery; a needs-feedback session should emphasize reply/approve; a completed session should emphasize PR review or follow-up.
- Impact: Users must understand internal session mechanics before they can do meaningful work. The UI exposes controls but not decisions.
- Recommendation: Make the primary action area state-aware. Failed: diagnose/retry/follow-up. Needs feedback: reply/approve/request changes. Completed: view PR/copy summary/create follow-up. Move export/debug/delete into secondary overflow unless debug mode is explicitly enabled.
- Suggested command: `/distill` and `/clarify`.

### Low Severity

#### L1. Login page is clear but visually disconnected from the app shell

- Evidence: screenshots `01-login.png`, `02-login-filled.png`.
- Description: The login page is clean and functional, but the centered card on a dark empty canvas has little product context.
- Recommendation: Add a concise product cue or environment indicator without turning it into a marketing page.

#### L2. Settings page has too many high-risk actions in one scroll

- Evidence: screenshot `09-settings.png`, `29-mobile-settings.png`.
- Description: API key, import, export, theme, sign out, password update, and clear-all-data live in one column.
- Recommendation: Separate destructive/data-management actions from account and integration setup.

#### L3. Assistant panel appears on Sessions but has limited visible affordance

- Evidence: screenshot `05-sessions.png`.
- Description: `Assistant / Focused on this page` is present but does not clearly explain whether it is actionable, collapsible, or informational.
- Recommendation: Make its trigger/state clearer or hide it until useful actions are available.

#### L4. Some empty states are helpful but repetitive

- Evidence: screenshots `03-dashboard-after-login.png`, `05-sessions.png`, `07-workflows.png`.
- Description: Empty states consistently explain next steps, but repeated icon/card treatment makes setup, sessions, and workflows feel similar.
- Recommendation: Give each empty state a domain-specific next action and reduce repeated framing.

#### L5. Dark theme contrast appears acceptable, but the palette is one-note

- Evidence: all screenshots.
- Description: The restrained dark interface is coherent, but it relies heavily on the same slate surfaces and blue primary accent.
- Recommendation: Introduce restrained semantic color for statuses and page identity, especially dashboard/session states.

## Positive Findings

- Auth flow is straightforward; labels and forgot-password link are discoverable.
- The sidebar and bottom mobile nav preserve the main routes consistently.
- The API key input has an accessible `aria-label` and uses a password type.
- New-session fields include labels, character counts, required indicators, and alert-based validation.
- The workflow empty state gives a direct create action.
- The dashboard after setup provides useful operational data: active sessions, completed count, failures, status distribution, recent sessions, and trend chart.
- Mobile layouts mostly reflow instead of hiding major features.

## Suggested Priority Plan

Immediate:

1. Fix settings hierarchy and API key setup clarity.
2. Redesign failed-session detail around failure diagnosis and recovery.
3. Redesign needs-feedback detail around the required user response.
4. Fix session detail hydration error and verify action binding.
5. Verify command menu keyboard behavior.

Short term:

1. Improve new-session validation and repository-blocker messaging.
2. Add mobile bottom spacing across long forms.
3. Add search/filter to integrations and redesign the select-integration dialog.
4. Improve sessions list density, state taxonomy, sorting, and row affordances.
5. Fix dashboard chart container warnings.

Medium term:

1. Reduce nested cards and repeated page headings.
2. Give major surfaces stronger domain-specific hierarchy.
3. Add more distinctive status color usage while preserving contrast.

## Route Coverage

Tested deployed routes:

- `/login`
- `/`
- `/sessions`
- `/sessions/13964579938180368998`
- `/sessions/new`
- `/workflows`
- `/integrations`
- `/settings`
- `/forgot-password` while authenticated, which redirected to `/`

Tested interactions:

- Login with provided mock account.
- Save Jules API key, including targeted retest.
- Navigate sidebar and direct URLs.
- Use live Sessions after API key setup, including status filters, grouping, row navigation, and session detail review.
- Opened representative `Failed`, `Needs Feedback`, and `Completed` sessions and clicked state/detail controls including Debug, Changes, Assistant quick actions, and repository selection in New Session.
- Submit new-session form empty.
- Open workflow creation UI.
- Open integration selection dialog.
- Open command menu and type a query.
- Desktop and mobile route passes.
