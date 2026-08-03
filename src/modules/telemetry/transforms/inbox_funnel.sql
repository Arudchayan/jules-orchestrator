-- Month 3 O1: Inbox funnel transform foundation.
--
-- Grain: one row per Jules session snapshot.
-- Source: JulesSessionSnapshot.
-- Intent:
--   1. Classify each session into the inbox funnel stage operators act on:
--      needs_you, running, review, done.
--   2. Count sessions by stage and failure presence for the analytics summary.
--   3. Preserve the latest create/update timestamps for downstream freshness checks.
--
-- This is documented SQL for the future warehouse DAG. The in-app foundation uses
-- pure TypeScript aggregations over the same snapshot-like shape until a warehouse
-- runner is introduced.

with snapshots as (
  select
    "julesSessionId",
    state,
    "hasPr",
    "failReasonRaw",
    "createTime",
    "updateTime"
  from "JulesSessionSnapshot"
),
classified as (
  select
    *,
    case
      when state in ('AWAITING_USER_FEEDBACK', 'AWAITING_PLAN_APPROVAL', 'FAILED') then 'needs_you'
      when state in ('QUEUED', 'PLANNING', 'IN_PROGRESS', 'PAUSED') then 'running'
      when state = 'COMPLETED' and "hasPr" then 'review'
      else 'done'
    end as inbox_stage
  from snapshots
)
select
  inbox_stage,
  count(*) as sessions,
  count(*) filter (where state = 'FAILED') as failed_sessions,
  max(coalesce("updateTime", "createTime")) as last_seen_at
from classified
group by inbox_stage;
