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
    user: {
      findUnique: vi.fn(),
    },
    teamMember: {
      findMany: vi.fn(),
    },
    julesSessionSnapshot: {
      findMany: vi.fn(),
    },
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
    // Default: user unknown to the DB keeps the legacy unfiltered view.
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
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

    const response = await GET(
      new Request("http://localhost/api/inbox/stream", {
        headers: { "Last-Event-ID": lastEventId },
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

    const response = await GET(
      new Request("http://localhost/api/inbox/stream", {
        headers: { "Last-Event-ID": "2026-07-25T06:00:00.000Z" },
      }),
    )

    const reader = response.body!.getReader()
    const chunks = [
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
    ].join("")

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

  it("filters transition events to the caller's teams (G66)", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "user-1" } as never)
    vi.mocked(prisma.teamMember.findMany)
      .mockResolvedValueOnce([{ userId: "user-1", teamId: "t1" }] as never)
      .mockResolvedValueOnce([
        { userId: "user-1", teamId: "t1" },
        { userId: "u-mate", teamId: "t1" },
      ] as never)
    vi.mocked(prisma.ingestCursor.findUnique).mockResolvedValue({
      lastSuccessAt: new Date("2026-07-25T06:02:00.000Z"),
    } as never)
    vi.mocked(prisma.sessionStateTransition.findMany).mockResolvedValue([
      {
        id: "transition-mate",
        julesSessionId: "session-mate",
        fromState: "IN_PROGRESS",
        toState: "AWAITING_USER_FEEDBACK",
        observedAt: new Date("2026-07-25T06:01:00.000Z"),
      },
      {
        id: "transition-stranger",
        julesSessionId: "session-stranger",
        fromState: "IN_PROGRESS",
        toState: "AWAITING_USER_FEEDBACK",
        observedAt: new Date("2026-07-25T06:01:30.000Z"),
      },
    ] as never)
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([
      { julesSessionId: "session-mate", userId: "u-mate" },
      { julesSessionId: "session-stranger", userId: "u-stranger" },
    ] as never)

    const response = await GET(new Request("http://localhost/api/inbox/stream"))

    const reader = response.body!.getReader()
    const chunks = [
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
      await readChunk(reader),
    ].join("")

    await reader.cancel()

    expect(chunks).toContain('"julesSessionId":"session-mate"')
    expect(chunks).not.toContain("session-stranger")
    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith({
      where: { julesSessionId: { in: ["session-mate", "session-stranger"] } },
      select: { julesSessionId: true, userId: true },
    })
  })
})
