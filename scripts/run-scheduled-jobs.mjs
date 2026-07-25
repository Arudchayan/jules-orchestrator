#!/usr/bin/env node

import { PrismaClient } from "@prisma/client";

const CLAIM_SQL = `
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

function buildTriggerData(job, scheduledAt) {
  const idempotencyKey = `${job.id}:${scheduledAt}`;
  return {
    payload: {
      scheduledJobId: job.id,
      cron: job.cron,
      timezone: job.timezone,
      scheduledAt,
    },
    triggerFingerprint: idempotencyKey,
    idempotencyKey,
  };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log("DATABASE_URL is not set; scheduled workflow worker skipped.");
    return;
  }

  const batchSize = Number.parseInt(process.env.SCHEDULED_JOB_BATCH_SIZE ?? "25", 10);
  const prisma = new PrismaClient();

  try {
    const claimedJobs = await prisma.$transaction(async (tx) => {
      return tx.$queryRawUnsafe(CLAIM_SQL, Number.isFinite(batchSize) ? batchSize : 25);
    });

    const scheduledAt = new Date().toISOString();
    for (const job of claimedJobs) {
      const triggerData = buildTriggerData(job, scheduledAt);
      const existing = await prisma.workflowRun.findFirst({
        where: {
          workflowId: job.workflowId,
          triggeredBy: "schedule",
          triggerData: JSON.stringify(triggerData),
        },
        select: { id: true },
      });
      if (existing) continue;

      await prisma.workflowRun.create({
        data: {
          workflowId: job.workflowId,
          status: "pending",
          triggeredBy: "schedule",
          triggerData: JSON.stringify(triggerData),
          context: JSON.stringify({
            variables: {
              workflowId: job.workflowId,
              scheduledJobId: job.id,
              scheduledAt,
            },
            sessions: {},
            outputs: {},
            errors: [],
            telemetry: {
              triggerFingerprint: triggerData.triggerFingerprint,
            },
          }),
        },
      });
    }

    console.log(`Claimed ${claimedJobs.length} scheduled job${claimedJobs.length === 1 ? "" : "s"}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
