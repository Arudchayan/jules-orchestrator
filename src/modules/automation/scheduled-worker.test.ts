import { describe, expect, it } from "vitest";

import { SCHEDULED_JOB_CLAIM_SQL, buildScheduledJobRunPayload } from "./scheduled-worker";

describe("scheduled worker helpers", () => {
  it("claims scheduled jobs with SKIP LOCKED", () => {
    expect(SCHEDULED_JOB_CLAIM_SQL).toContain("FOR UPDATE SKIP LOCKED");
    expect(SCHEDULED_JOB_CLAIM_SQL).toContain('"ScheduledJob"');
  });

  it("builds idempotent scheduled run payloads", () => {
    expect(
      buildScheduledJobRunPayload(
        {
          id: "job-1",
          workflowId: "workflow-1",
          cron: "0 * * * *",
          timezone: "UTC",
        },
        "2026-07-25T07:00:00.000Z",
      ),
    ).toEqual({
      payload: {
        scheduledJobId: "job-1",
        cron: "0 * * * *",
        timezone: "UTC",
        scheduledAt: "2026-07-25T07:00:00.000Z",
      },
      triggerFingerprint: "job-1:2026-07-25T07:00:00.000Z",
      idempotencyKey: "job-1:2026-07-25T07:00:00.000Z",
    });
  });
});
