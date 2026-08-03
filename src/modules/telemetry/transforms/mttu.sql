-- Month 3 O1/O2: Mean time to unblock transform foundation.
--
-- Concept:
--   MTTU measures elapsed time from the first observation of a session waiting on
--   an operator (AWAITING_PLAN_APPROVAL or AWAITING_USER_FEEDBACK) until the first
--   later observation where it leaves that waiting state.
--
-- Preferred source once retained history is available:
--   SessionStateTransition(julesSessionId, fromState, toState, observedAt)
--
-- Pseudocode DAG:
--   1. Identify transition rows where toState is an operator-waiting state.
--   2. For each wait start, find the next transition for the same session where
--      toState is not operator-waiting.
--   3. Compute extract(epoch from (unblocked_at - blocked_at)) / 60.
--   4. Average across completed unblock intervals for the reporting window.
--
-- The TypeScript helper `computeMttuMinutes` implements this same definition for
-- snapshot-like arrays by grouping observations per Jules session and ordering by
-- observed/update/create time.

with ordered_transitions as (
  select
    "julesSessionId",
    "toState",
    "observedAt",
    lead("toState") over (
      partition by "julesSessionId"
      order by "observedAt"
    ) as next_state,
    lead("observedAt") over (
      partition by "julesSessionId"
      order by "observedAt"
    ) as next_observed_at
  from "SessionStateTransition"
),
unblock_intervals as (
  select
    "julesSessionId",
    "observedAt" as blocked_at,
    next_observed_at as unblocked_at,
    extract(epoch from (next_observed_at - "observedAt")) / 60.0 as unblock_minutes
  from ordered_transitions
  where "toState" in ('AWAITING_PLAN_APPROVAL', 'AWAITING_USER_FEEDBACK')
    and next_state not in ('AWAITING_PLAN_APPROVAL', 'AWAITING_USER_FEEDBACK')
    and next_observed_at is not null
)
select
  avg(unblock_minutes) as mttu_minutes,
  count(*) as unblocked_sessions
from unblock_intervals;
