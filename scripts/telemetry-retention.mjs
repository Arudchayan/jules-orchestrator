#!/usr/bin/env node

const RAW_RETENTION_DAYS = Number(process.env.TELEMETRY_RAW_RETENTION_DAYS ?? 30)

function usage() {
  return [
    "Usage: DATABASE_URL=... npm run telemetry:retention",
    "",
    "Applies Month 1 telemetry retention defaults:",
    `- delete OperatorEvent rows older than ${RAW_RETENTION_DAYS} days`,
    `- delete SessionStateTransition rows older than ${RAW_RETENTION_DAYS} days`,
    `- clear JulesSessionSnapshot.rawJson older than ${RAW_RETENTION_DAYS} days while keeping aggregate columns`,
    "",
    "Set TELEMETRY_RAW_RETENTION_DAYS to override the default raw retention window.",
  ].join("\n")
}

function cutoffDate(days) {
  const cutoff = new Date()
  cutoff.setUTCDate(cutoff.getUTCDate() - days)
  return cutoff
}

async function main() {
  if (process.argv.includes("--help")) {
    console.log(usage())
    return
  }

  if (!process.env.DATABASE_URL) {
    console.log("Skipping telemetry retention; missing DATABASE_URL.")
    console.log("")
    console.log(usage())
    return
  }

  const { PrismaClient } = await import("@prisma/client")
  const prisma = new PrismaClient()
  const cutoff = cutoffDate(RAW_RETENTION_DAYS)

  try {
    const [operatorEvents, transitions, snapshots] = await prisma.$transaction([
      prisma.operatorEvent.deleteMany({
        where: { createdAt: { lt: cutoff } },
      }),
      prisma.sessionStateTransition.deleteMany({
        where: { observedAt: { lt: cutoff } },
      }),
      prisma.julesSessionSnapshot.updateMany({
        where: {
          syncedAt: { lt: cutoff },
          rawJson: { not: null },
        },
        data: { rawJson: null },
      }),
    ])

    console.log(
      `Telemetry retention complete at ${new Date().toISOString()}: deleted ${operatorEvents.count} operator events, deleted ${transitions.count} transitions, cleared ${snapshots.count} raw snapshots.`,
    )
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
