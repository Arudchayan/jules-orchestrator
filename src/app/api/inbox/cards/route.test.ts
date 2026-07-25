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
    julesSessionSnapshot: {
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

describe("GET /api/inbox/cards", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    env.DATABASE_URL = "postgres://mock"
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    })
  })

  it("requires authentication", async () => {
    vi.mocked(auth).mockResolvedValue(null)

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(401)
    expect(body).toEqual({ error: "Unauthorized" })
    expect(prisma.julesSessionSnapshot.findMany).not.toHaveBeenCalled()
  })

  it("returns projected inbox cards from Jules snapshots", async () => {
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
        userId: null,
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
        },
      ],
    })
    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith({
      orderBy: [{ updateTime: "desc" }, { createTime: "desc" }],
      take: 500,
      select: expect.objectContaining({
        julesSessionId: true,
        lastAgentQuestion: true,
        minutesWaiting: true,
      }),
    })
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
