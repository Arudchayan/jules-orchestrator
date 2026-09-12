import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { auth } from "@/auth"
import { env } from "@/env"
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
    julesSessionSnapshot: {
      findMany: vi.fn(),
    },
    teamMember: {
      findMany: vi.fn(),
    },
    operatorEvent: {
      findMany: vi.fn(),
    },
  },
}))

vi.mock("@/lib/logger", () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    child: () => ({ error: vi.fn() }),
  },
}))

function requestWithUrl(url: string): NextRequest {
  return { url } as NextRequest
}

describe("GET /api/inbox/cards", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    env.DATABASE_URL = "postgres://mock"
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    })
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "user-1" } as never)
    vi.mocked(prisma.operatorEvent.findMany).mockResolvedValue([])
    // Default: solo user in no team — visibility collapses to self.
    vi.mocked(prisma.teamMember.findMany).mockResolvedValue([])
  })

  it("requires authentication", async () => {
    vi.mocked(auth).mockResolvedValue(null)

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(401)
    expect(body).toEqual({ error: "Unauthorized" })
    expect(prisma.julesSessionSnapshot.findMany).not.toHaveBeenCalled()
  })

  it("returns projected inbox cards scoped to the current user", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([
      {
        julesSessionId: "session-1",
        title: "Needs answer",
        state: "AWAITING_USER_FEEDBACK",
        prompt: "Question for the operator",
        source: "github/acme/app",
        url: "https://jules.google.com/session/session-1",
        hasPr: false,
        failReasonRaw: null,
        lastAgentQuestion: "Can I update dependencies?",
        minutesWaiting: 42,
        createTime: new Date("2026-07-25T05:00:00.000Z"),
        updateTime: new Date("2026-07-25T05:30:00.000Z"),
        rawJson: "{}",
        syncedAt: new Date("2026-07-25T05:31:00.000Z"),
        userId: "user-1",
      },
    ] as never)

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      ok: true,
      configured: true,
      snapshotAvailable: true,
      cards: [
        {
          id: "session-1",
          title: "Needs answer",
          prompt: "Question for the operator",
          repoLabel: "acme/app",
          source: "github/acme/app",
          column: "needs_you",
          minutesWaiting: 42,
          lastAgentQuestion: "Can I update dependencies?",
          claimedBy: null,
          claimedAt: null,
        },
      ],
      nextCursor: null,
    })
    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith({
      where: { OR: [{ userId: { in: ["user-1"] } }, { userId: null }] },
      orderBy: [{ updateTime: "desc" }, { createTime: "desc" }],
      take: 50,
      select: expect.objectContaining({
        julesSessionId: true,
        lastAgentQuestion: true,
        minutesWaiting: true,
      }),
    })
  })

  it("joins the latest claim event into cards", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([
      {
        julesSessionId: "session-1",
        title: "Needs answer",
        state: "AWAITING_USER_FEEDBACK",
        prompt: "Question",
        source: "github/acme/app",
        url: null,
        hasPr: false,
        failReasonRaw: null,
        lastAgentQuestion: null,
        minutesWaiting: 1,
        createTime: new Date("2026-07-25T05:00:00.000Z"),
        updateTime: new Date("2026-07-25T05:30:00.000Z"),
        rawJson: "{}",
        syncedAt: new Date("2026-07-25T05:31:00.000Z"),
        userId: "user-1",
      },
    ] as never)
    vi.mocked(prisma.operatorEvent.findMany).mockResolvedValue([
      {
        sessionId: "session-1",
        payload: JSON.stringify({ claimedBy: "operator@example.com" }),
        userId: "user-1",
        createdAt: new Date("2026-07-25T06:00:00.000Z"),
      },
    ] as never)

    const response = await GET()
    const body = await response.json()

    expect(body.cards[0]).toMatchObject({
      id: "session-1",
      claimedBy: "operator@example.com",
      claimedAt: "2026-07-25T06:00:00.000Z",
    })
    expect(prisma.operatorEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { type: "claim", sessionId: { in: ["session-1"] } },
      }),
    )
  })

  it("paginates with cursor and limit", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([] as never)

    await GET(requestWithUrl("http://localhost/api/inbox/cards?cursor=session-9&limit=10"))

    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ userId: { in: ["user-1"] } }, { userId: null }] },
        cursor: { julesSessionId: "session-9" },
        skip: 1,
        take: 10,
      }),
    )
  })

  it("pages 60 seeds across 2 pages with chained nextCursor", async () => {
    const seeds = Array.from({ length: 60 }, (_, index) => ({
      julesSessionId: `session-${index}`,
      title: `Session ${index}`,
      state: "AWAITING_USER_FEEDBACK",
      prompt: `Prompt ${index}`,
      source: "github/acme/app",
      url: null,
      hasPr: false,
      failReasonRaw: null,
      lastAgentQuestion: null,
      minutesWaiting: index,
      createTime: new Date("2026-07-25T05:00:00.000Z"),
      updateTime: new Date("2026-07-25T05:30:00.000Z"),
      rawJson: "{}",
      syncedAt: new Date("2026-07-25T05:31:00.000Z"),
      userId: "user-1",
    }))
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockImplementation(async (args: unknown) => {
      const { cursor, skip, take } = args as {
        cursor?: { julesSessionId: string }
        skip?: number
        take?: number
      }
      let start = 0
      if (cursor?.julesSessionId) {
        const index = seeds.findIndex((seed) => seed.julesSessionId === cursor.julesSessionId)
        start = index >= 0 ? index + (skip ?? 0) : 0
      }
      return seeds.slice(start, start + (take ?? 50)) as never
    })

    const first = await GET(requestWithUrl("http://localhost/api/inbox/cards?limit=50"))
    const firstBody = await first.json()

    expect(firstBody.cards).toHaveLength(50)
    expect(firstBody.nextCursor).toBe("session-49")

    const second = await GET(
      requestWithUrl(`http://localhost/api/inbox/cards?limit=50&cursor=${firstBody.nextCursor}`),
    )
    const secondBody = await second.json()

    expect(secondBody.cards).toHaveLength(10)
    expect(secondBody.nextCursor).toBeNull()
    const allIds = [...firstBody.cards, ...secondBody.cards].map(
      (card: { id: string }) => card.id,
    )
    expect(new Set(allIds).size).toBe(60)
  })

  it("scopes reads to teammates and hides other teams (G66)", async () => {
    vi.mocked(prisma.teamMember.findMany)
      .mockResolvedValueOnce([{ userId: "user-1", teamId: "t1" }] as never)
      .mockResolvedValueOnce([
        { userId: "user-1", teamId: "t1" },
        { userId: "u-mate", teamId: "t1" },
      ] as never)
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([] as never)

    await GET(requestWithUrl("http://localhost/api/inbox/cards"))

    // Teammate u-mate is visible; u-stranger (other team) never appears in
    // the filter; unattributed rows stay shared.
    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ userId: { in: ["user-1", "u-mate"] } }, { userId: null }],
        },
      }),
    )
  })

  it("clamps limit to the 50-row maximum instead of raising it", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([] as never)

    await GET(requestWithUrl("http://localhost/api/inbox/cards?limit=500"))

    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 50 }),
    )
  })

  it("returns unavailable when DATABASE_URL is not configured", async () => {
    env.DATABASE_URL = undefined

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      ok: true,
      configured: false,
      snapshotAvailable: false,
      cards: [],
    })
    expect(prisma.julesSessionSnapshot.findMany).not.toHaveBeenCalled()
  })
})
