import { buildWorkflowRunTriggerData } from "./api-helpers";

export const SCHEDULED_JOB_CLAIM_SQL = `
WITH due_jobs AS (
  SELECT id
  FROM "ScheduledJob"
  WHERE enabled = true
    AND ("nextRun" IS NULL OR "nextRun" <= NOW())
  ORDER BY "nextRun" NULLS FIRST, "createdAt"
  LIMIT $1
  FOR UPDATE SKIP LOCKED
)
UPDATE "ScheduledJob"
SET "lastRun" = NOW(),
    "nextRun" = NOW() + INTERVAL '1 hour',
    "updatedAt" = NOW()
WHERE id IN (SELECT id FROM due_jobs)
RETURNING id, "workflowId", cron, timezone;
`.trim();

export type ClaimedScheduledJob = {
  id: string;
  workflowId: string;
  cron: string;
  timezone: string;
};

export function buildScheduledJobRunPayload(job: ClaimedScheduledJob, scheduledAt: string) {
  return buildWorkflowRunTriggerData({
    payload: {
      scheduledJobId: job.id,
      cron: job.cron,
      timezone: job.timezone,
      scheduledAt,
    },
    idempotencyKey: `${job.id}:${scheduledAt}`,
  });
}
