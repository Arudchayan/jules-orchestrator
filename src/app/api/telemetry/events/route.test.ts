import { beforeEach, describe, expect, it, vi } from "vitest"

import { auth } from "@/auth"
import { env } from "@/env"
import prisma from "@/lib/db"

import { POST } from "./route"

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
    operatorEvent: {
      create: vi.fn(),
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

function request(body: unknown) {
  return new Request("http://localhost/api/telemetry/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

describe("POST /api/telemetry/events", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    env.DATABASE_URL = "postgres://mock"
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    })
    vi.mocked(prisma.operatorEvent.create).mockResolvedValue({
      id: "event-1",
      type: "inbox_view",
      sessionId: null,
      userId: "user-1",
      payload: "{}",
      createdAt: new Date("2026-07-25T06:00:00.000Z"),
    } as never)
  })

  it("persists allowed inbox operator events", async () => {
    const response = await POST(
      request({
        type: "session_opened",
        sessionId: "session-1",
        payload: { source: "hover_action" },
      }),
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toMatchObject({ ok: true, eventId: "event-1" })
    expect(prisma.operatorEvent.create).toHaveBeenCalledWith({
      data: {
        type: "session_opened",
        sessionId: "session-1",
        userId: "user-1",
        payload: "{\"source\":\"hover_action\"}",
      },
    })
  })

  it("gracefully accepts events without DATABASE_URL", async () => {
    env.DATABASE_URL = undefined

    const response = await POST(request({ type: "inbox_view", payload: { view: "list" } }))
    const body = await response.json()

    expect(response.status).toBe(202)
    expect(body).toMatchObject({ ok: true, persisted: false })
    expect(prisma.operatorEvent.create).not.toHaveBeenCalled()
  })

  it("rejects unsupported event types", async () => {
    const response = await POST(request({ type: "unknown_event" }))

    expect(response.status).toBe(400)
    expect(prisma.operatorEvent.create).not.toHaveBeenCalled()
  })

  it("accepts but does not persist unauthenticated events", async () => {
    vi.mocked(auth).mockResolvedValue(null)

    const response = await POST(request({ type: "inbox_view", payload: { view: "list" } }))
    const body = await response.json()

    expect(response.status).toBe(202)
    expect(body).toMatchObject({ ok: true, persisted: false })
    expect(prisma.operatorEvent.create).not.toHaveBeenCalled()
  })
})
