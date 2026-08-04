// @vitest-environment node
// This is a pure server route test (no DOM). The node environment avoids the
// jsdom/undici AbortSignal realm mismatch that breaks on Node >= 24.
import { beforeEach, describe, expect, it, vi } from "vitest"

import { auth } from "@/auth"
import prisma from "@/lib/db"

import { GET } from "./route"

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}))

vi.mock("@/env", () => ({
  env: {
    DATABASE_URL: "postgres://mock",
    NODE_ENV: "test",
  },
}))

vi.mock("@/lib/db", () => ({
  default: {
    ingestCursor: {
      findUnique: vi.fn(),
    },
    sessionStateTransition: {
      findMany: vi.fn(),
    },
  },
}))

vi.mock("@/lib/logger", () => ({
  logger: {
    warn: vi.fn(),
  },
}))

async function readChunk(reader: ReadableStreamDefaultReader<Uint8Array>): Promise<string> {
  const result = await reader.read()
  expect(result.done).toBe(false)
  return new TextDecoder().decode(result.value)
}

describe("GET /api/inbox/stream", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    })
    vi.mocked(prisma.sessionStateTransition.findMany).mockResolvedValue([])
  })

  it("requires authentication", async () => {
    vi.mocked(auth).mockResolvedValue(null)

    const response = await GET(new Request("http://localhost/api/inbox/stream"))

    expect(response.status).toBe(401)
  })

  it("acknowledges Last-Event-ID and suppresses a duplicate sync event", async () => {
    const lastEventId = "2026-07-25T06:00:00.000Z"
    vi.mocked(prisma.ingestCursor.findUnique).mockResolvedValue({
      lastSuccessAt: new Date(lastEventId),
    } as never)

    const abort = new AbortController()
    const response = await GET(
      new Request("http://localhost/api/inbox/stream", {
        headers: { "Last-Event-ID": lastEventId },
        signal: abort.signal,
      }),
    )

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toContain("text/event-stream")

    const reader = response.body!.getReader()
    const chunks = [
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
    ].join("")

    await Promise.resolve()
    abort.abort()
    await reader.cancel()

    expect(chunks).toContain(`: last-event-id ${lastEventId}`)
    expect(chunks).not.toContain("event: sync")
    expect(prisma.ingestCursor.findUnique).toHaveBeenCalledWith({
      where: { key: "jules-sessions" },
      select: { lastSuccessAt: true },
    })
  })

  it("emits real session transition events after Last-Event-ID when available", async () => {
    const observedAt = "2026-07-25T06:01:00.000Z"
    vi.mocked(prisma.ingestCursor.findUnique).mockResolvedValue({
      lastSuccessAt: new Date("2026-07-25T06:02:00.000Z"),
    } as never)
    vi.mocked(prisma.sessionStateTransition.findMany).mockResolvedValue([
      {
        id: "transition-1",
        julesSessionId: "session-1",
        fromState: "IN_PROGRESS",
        toState: "AWAITING_USER_FEEDBACK",
        observedAt: new Date(observedAt),
      },
    ] as never)

    const abort = new AbortController()
    const response = await GET(
      new Request("http://localhost/api/inbox/stream", {
        headers: { "Last-Event-ID": "2026-07-25T06:00:00.000Z" },
        signal: abort.signal,
      }),
    )

    const reader = response.body!.getReader()
    const chunks = [
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
    ].join("")

    await Promise.resolve()
    abort.abort()
    await reader.cancel()

    expect(chunks).toContain("event: transition")
    expect(chunks).toContain('"julesSessionId":"session-1"')
    expect(chunks).toContain('"toState":"AWAITING_USER_FEEDBACK"')
    expect(prisma.sessionStateTransition.findMany).toHaveBeenCalledWith({
      where: { observedAt: { gt: new Date("2026-07-25T06:00:00.000Z") } },
      orderBy: { observedAt: "asc" },
      take: 25,
      select: {
        id: true,
        julesSessionId: true,
        fromState: true,
        toState: true,
        observedAt: true,
      },
    })
  })
})
