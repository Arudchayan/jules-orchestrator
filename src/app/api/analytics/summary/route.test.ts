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
    error: vi.fn(),
    warn: vi.fn(),
    child: () => ({ error: vi.fn() }),
  },
}))

describe("GET /api/analytics/summary", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    })
    env.DATABASE_URL = "postgres://mock"
  })

  it("requires authentication", async () => {
    vi.mocked(auth).mockResolvedValue(null)

    const response = await GET()

    expect(response.status).toBe(401)
  })

  it("returns an ok empty summary when the database is not configured", async () => {
    env.DATABASE_URL = undefined

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      ok: true,
      configured: false,
      metrics: {
        totalSessions: 0,
        mttuMinutes: 0,
        unblockRate: 0,
        failureMix: { total: 0, categories: {} },
      },
    })
    expect(prisma.julesSessionSnapshot.findMany).not.toHaveBeenCalled()
  })

  it("aggregates snapshot metrics when the database is available", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([
      {
        julesSessionId: "failed-1",
        state: "FAILED",
        failReasonRaw: "npm ERR peer dep",
        minutesWaiting: null,
        createTime: new Date("2026-07-24T00:00:00.000Z"),
        updateTime: new Date("2026-07-24T01:00:00.000Z"),
      },
      {
        julesSessionId: "waiting-1",
        state: "AWAITING_USER_FEEDBACK",
        failReasonRaw: null,
        minutesWaiting: 45,
        createTime: new Date("2026-07-24T02:00:00.000Z"),
        updateTime: new Date("2026-07-24T03:00:00.000Z"),
      },
    ] as never)

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.configured).toBe(true)
    expect(body.metrics.totalSessions).toBe(2)
    expect(body.metrics.failureMix.categories.deps).toBe(1)
    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith({
      orderBy: { updateTime: "asc" },
      select: expect.objectContaining({
        julesSessionId: true,
        state: true,
        failReasonRaw: true,
      }),
    })
  })
})
