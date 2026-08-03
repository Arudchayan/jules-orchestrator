import { auth } from "@/auth"
import { env } from "@/env"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"
import { classifyFailure } from "@/modules/telemetry/failure-taxonomy"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type ExportSnapshot = {
  julesSessionId: string
  state: string
  hasPr: boolean
  failReasonRaw: string | null
  minutesWaiting: number | null
  updateTime: Date | null
}

function csvCell(value: string | number | boolean | null): string {
  if (value === null) return ""
  const text = String(value)
  if (!/[",\n\r]/.test(text)) return text
  return `"${text.replaceAll('"', '""')}"`
}

function row(values: readonly (string | number | boolean | null)[]): string {
  return values.map(csvCell).join(",")
}

function snapshotsToCsv(snapshots: readonly ExportSnapshot[]): string {
  const rows = [
    row(["julesSessionId", "state", "hasPr", "failReasonCategory", "minutesWaiting", "updatedAt"]),
  ]

  for (const snapshot of snapshots) {
    rows.push(
      row([
        snapshot.julesSessionId,
        snapshot.state,
        snapshot.hasPr,
        snapshot.state === "FAILED" ? classifyFailure(snapshot.failReasonRaw ?? "") : null,
        snapshot.minutesWaiting,
        snapshot.updateTime?.toISOString() ?? null,
      ]),
    )
  }

  return `${rows.join("\n")}\n`
}

function csvResponse(csv: string): Response {
  return new Response(csv, {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="metrics.csv"',
      "Content-Type": "text/csv; charset=utf-8",
    },
  })
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!env.DATABASE_URL) {
    return csvResponse(snapshotsToCsv([]))
  }

  try {
    const snapshots = await prisma.julesSessionSnapshot.findMany({
      orderBy: { updateTime: "asc" },
      select: {
        julesSessionId: true,
        state: true,
        hasPr: true,
        failReasonRaw: true,
        minutesWaiting: true,
        updateTime: true,
      },
    })

    return csvResponse(snapshotsToCsv(snapshots))
  } catch (error) {
    logger.warn({ err: error }, "Analytics CSV export degraded because snapshots could not be read")
    return csvResponse(snapshotsToCsv([]))
  }
}
