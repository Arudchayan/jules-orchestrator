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

describe("GET /api/analytics/export", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    })
  })

  it("requires authentication", async () => {
    vi.mocked(auth).mockResolvedValue(null)

    const response = await GET()

    expect(response.status).toBe(401)
  })

  it("returns CSV text with basic snapshot metrics", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([
      {
        julesSessionId: "session-1",
        state: "FAILED",
        hasPr: false,
        failReasonRaw: "vitest failed",
        minutesWaiting: null,
        updateTime: new Date("2026-07-24T01:00:00.000Z"),
      },
      {
        julesSessionId: "session-2",
        state: "COMPLETED",
        hasPr: true,
        failReasonRaw: null,
        minutesWaiting: null,
        updateTime: new Date("2026-07-24T02:00:00.000Z"),
      },
    ] as never)

    const response = await GET()
    const csv = await response.text()

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toContain("text/csv")
    expect(csv).toContain("julesSessionId,state,hasPr,failReasonCategory,minutesWaiting,updatedAt")
    expect(csv).toContain("session-1,FAILED,false,tests,,2026-07-24T01:00:00.000Z")
    expect(csv).toContain("session-2,COMPLETED,true,,,2026-07-24T02:00:00.000Z")
  })
})
