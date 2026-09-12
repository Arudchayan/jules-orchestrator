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
    teamMember: {
      findMany: vi.fn(),
    },
    julesSessionSnapshot: {
      findMany: vi.fn(),
    },
    workflowRun: {
      findMany: vi.fn(),
    },
    integrationEvent: {
      findMany: vi.fn(),
    },
    webhookInvocation: {
      findMany: vi.fn(),
    },
    ingestCursor: {
      findUnique: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
  },
}))

vi.mock("@/modules/telemetry/github-pr-merge-lag", () => ({
  fetchPrMergeLagFromGitHub: vi.fn().mockResolvedValue({ count: 0, averageHours: 0 }),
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
    // Default: user unknown to the DB keeps the legacy unfiltered view.
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    vi.mocked(prisma.workflowRun.findMany).mockResolvedValue([])
    vi.mocked(prisma.integrationEvent.findMany).mockResolvedValue([])
    vi.mocked(prisma.webhookInvocation.findMany).mockResolvedValue([])
    vi.mocked(prisma.ingestCursor.findUnique).mockResolvedValue(null)
    vi.mocked(prisma.notification.create).mockResolvedValue({ id: "notification-1" } as never)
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
        prompt: "Fix dependency install",
        source: "github.com/acme/app",
        url: null,
        rawJson: null,
        createTime: new Date("2026-07-24T00:00:00.000Z"),
        updateTime: new Date("2026-07-24T01:00:00.000Z"),
        syncedAt: new Date("2026-07-24T01:00:00.000Z"),
      },
      {
        julesSessionId: "waiting-1",
        state: "AWAITING_USER_FEEDBACK",
        failReasonRaw: null,
        minutesWaiting: 45,
        prompt: "Add docs",
        source: "github.com/acme/app",
        url: null,
        rawJson: null,
        createTime: new Date("2026-07-24T02:00:00.000Z"),
        updateTime: new Date("2026-07-24T03:00:00.000Z"),
        syncedAt: new Date("2026-07-24T03:00:00.000Z"),
      },
    ] as never)
    vi.mocked(prisma.workflowRun.findMany).mockResolvedValue([
      { status: "completed" },
      { status: "failed" },
    ] as never)
    vi.mocked(prisma.integrationEvent.findMany).mockResolvedValue([{ status: "received" }] as never)
    vi.mocked(prisma.webhookInvocation.findMany).mockResolvedValue([{ status: "success" }] as never)
    vi.mocked(prisma.ingestCursor.findUnique).mockResolvedValue({
      lastSuccessAt: new Date(),
      lastError: null,
    } as never)

    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.configured).toBe(true)
    expect(body.metrics.totalSessions).toBe(2)
    expect(body.metrics.failureMix.categories.deps).toBe(1)
    expect(body.metrics.repoCohorts[0]).toMatchObject({ repo: "acme/app", total: 2 })
    expect(body.metrics.workflowHealth).toMatchObject({ totalRuns: 2, completed: 1, failed: 1 })
    expect(body.metrics.webhookVolume).toMatchObject({ totalEvents: 1, totalInvocations: 1 })
    expect(body.metrics.promptFailureInsights).toHaveLength(3)
    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { updateTime: "asc" },
        select: expect.objectContaining({
          julesSessionId: true,
          state: true,
          failReasonRaw: true,
          prompt: true,
          source: true,
        }),
      }),
    )
  })

  it("scopes snapshots and runs to the caller's teams (G66)", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "user-1" } as never)
    vi.mocked(prisma.teamMember.findMany)
      .mockResolvedValueOnce([{ userId: "user-1", teamId: "t1" }] as never)
      .mockResolvedValueOnce([
        { userId: "user-1", teamId: "t1" },
        { userId: "u-mate", teamId: "t1" },
      ] as never)
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([] as never)

    const response = await GET()
    expect(response.status).toBe(200)

    expect(prisma.julesSessionSnapshot.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ userId: { in: ["user-1", "u-mate"] } }, { userId: null }] },
      }),
    )
    expect(prisma.workflowRun.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workflow: {
            OR: [
              { userId: { in: ["user-1", "u-mate"] } },
              { teamId: { in: ["t1"] } },
              { userId: null, teamId: null },
            ],
          },
        },
      }),
    )
  })
})
