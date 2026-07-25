# Session Hero Workshop

The session hero states are documented for visual review without requiring Storybook.

| State | Component | Primary action | Visual note |
| --- | --- | --- | --- |
| Needs feedback | `NeedsFeedbackHero` | Reply to Jules | Amber operator-blocked treatment. |
| Plan approval | `PlanApprovalHero` | Approve Plan | Amber approval treatment with secondary reply. |
| Failed | `FailedHero` | Retry Session | Destructive treatment with failure taxonomy. |
| Completed | `CompletedHero` | Open Pull Request | Emerald review-ready treatment when a PR exists. |

Review protocol:

1. Open a fixture session in each state.
2. Verify the hero has exactly one primary action.
3. Check reduced-motion behavior with OS reduced motion enabled.
4. Capture a Playwright screenshot through `e2e/session-heroes-visual.spec.ts`.
