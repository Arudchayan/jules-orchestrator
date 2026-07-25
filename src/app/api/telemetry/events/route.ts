import { NextResponse } from "next/server"
import { z } from "zod"

import { auth } from "@/auth"
import { env } from "@/env"
import { withErrorHandler } from "@/lib/api-error-handler"
import prisma from "@/lib/db"
import { logger } from "@/lib/logger"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const OPERATOR_EVENT_TYPES = ["inbox_view", "session_opened", "bulk_reply"] as const

const operatorEventSchema = z.object({
  type: z.enum(OPERATOR_EVENT_TYPES),
  sessionId: z.string().trim().min(1).nullable().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
})

function payloadString(payload: Record<string, unknown> | undefined): string {
  return JSON.stringify(payload ?? {})
}

async function POST_HANDLER(request: Request) {
  const parsed = operatorEventSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid telemetry event",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    )
  }

  if (!env.DATABASE_URL) {
    return NextResponse.json(
      {
        ok: true,
        persisted: false,
        message: "Database is not configured; telemetry event was accepted but not stored.",
      },
      { status: 202, headers: { "Cache-Control": "private, no-store" } },
    )
  }

  const session = await auth()

  try {
    const event = await prisma.operatorEvent.create({
      data: {
        type: parsed.data.type,
        sessionId: parsed.data.sessionId ?? null,
        userId: session?.user?.id ?? null,
        payload: payloadString(parsed.data.payload),
      },
    })

    return NextResponse.json(
      {
        ok: true,
        persisted: true,
        eventId: event.id,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    logger.warn({ err: error, type: parsed.data.type }, "Failed to persist operator telemetry event")
    return NextResponse.json(
      {
        ok: true,
        persisted: false,
        message: "Telemetry event was accepted but not stored.",
      },
      { status: 202, headers: { "Cache-Control": "private, no-store" } },
    )
  }
}

export const POST = withErrorHandler(POST_HANDLER)
