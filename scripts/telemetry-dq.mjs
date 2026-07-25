#!/usr/bin/env node

function usage() {
  return [
    "Usage: DATABASE_URL=... npm run telemetry:dq",
    "",
    "Checks Month 1 telemetry data quality:",
    "- JulesSessionSnapshot rows with null updateTime",
    "- SessionStateTransition rows whose julesSessionId has no snapshot",
  ].join("\n")
}

async function main() {
  if (process.argv.includes("--help")) {
    console.log(usage())
    return
  }

  if (!process.env.DATABASE_URL) {
    console.log("Skipping telemetry data-quality checks; missing DATABASE_URL.")
    console.log("")
    console.log(usage())
    return
  }

  const { PrismaClient } = await import("@prisma/client")
  const prisma = new PrismaClient()

  try {
    const nullUpdateTime = await prisma.julesSessionSnapshot.findMany({
      where: { updateTime: null },
      select: { julesSessionId: true, state: true, syncedAt: true },
      take: 50,
    })

    const transitionSessionIds = await prisma.sessionStateTransition.findMany({
      distinct: ["julesSessionId"],
      select: { julesSessionId: true },
      take: 1000,
    })
    const snapshotIds = await prisma.julesSessionSnapshot.findMany({
      where: {
        julesSessionId: {
          in: transitionSessionIds.map((transition) => transition.julesSessionId),
        },
      },
      select: { julesSessionId: true },
    })
    const snapshotIdSet = new Set(snapshotIds.map((snapshot) => snapshot.julesSessionId))
    const orphanTransitions = transitionSessionIds
      .map((transition) => transition.julesSessionId)
      .filter((julesSessionId) => !snapshotIdSet.has(julesSessionId))

    const result = {
      checkedAt: new Date().toISOString(),
      nullUpdateTimeCount: nullUpdateTime.length,
      nullUpdateTime,
      orphanTransitionSessionCount: orphanTransitions.length,
      orphanTransitionSessionIds: orphanTransitions.slice(0, 50),
    }

    console.log(JSON.stringify(result, null, 2))

    if (nullUpdateTime.length > 0 || orphanTransitions.length > 0) {
      process.exitCode = 1
    }
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
