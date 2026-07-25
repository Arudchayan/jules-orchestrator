#!/usr/bin/env node

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function arg(name) {
  const prefix = `--${name}=`;
  const match = process.argv.find((value) => value.startsWith(prefix));
  return match ? match.slice(prefix.length) : null;
}

function isEnabled() {
  return process.env.OPERATOR_DIGEST_ENABLED === "true" || process.argv.includes("--dry-run");
}

function weekStart() {
  const days = Number(arg("days") ?? 7);
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - (Number.isFinite(days) && days > 0 ? days : 7));
  return date;
}

async function buildDigest(since) {
  const [snapshots, events] = await Promise.all([
    prisma.julesSessionSnapshot.findMany({
      where: { syncedAt: { gte: since } },
      select: {
        state: true,
        hasPr: true,
        failReasonRaw: true,
      },
    }),
    prisma.operatorEvent.findMany({
      where: { createdAt: { gte: since } },
      select: { type: true },
    }),
  ]);

  const failed = snapshots.filter((snapshot) => snapshot.state === "FAILED").length;
  const needsYou = snapshots.filter((snapshot) =>
    snapshot.state === "AWAITING_USER_FEEDBACK" ||
    snapshot.state === "AWAITING_PLAN_APPROVAL"
  ).length;
  const prs = snapshots.filter((snapshot) => snapshot.hasPr).length;

  return [
    "Jules Orchestrator weekly digest",
    `Window start: ${since.toISOString()}`,
    `Snapshots synced: ${snapshots.length}`,
    `NeedsYou: ${needsYou}`,
    `Failed: ${failed}`,
    `Pull requests: ${prs}`,
    `Operator events: ${events.length}`,
  ].join("\n");
}

async function main() {
  if (!isEnabled()) {
    console.log("Weekly digest skipped: set OPERATOR_DIGEST_ENABLED=true or pass --dry-run.");
    return;
  }

  if (!process.env.DATABASE_URL) {
    console.log("Weekly digest skipped: DATABASE_URL is not configured.");
    return;
  }

  const digest = await buildDigest(weekStart());
  const webhookUrl = process.env.OPERATOR_DIGEST_WEBHOOK_URL;
  if (!webhookUrl || process.argv.includes("--dry-run")) {
    console.log(digest);
    return;
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: digest }),
  });
  if (!response.ok) {
    throw new Error(`Digest webhook failed with ${response.status}`);
  }
  console.log("Weekly operator digest sent.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
