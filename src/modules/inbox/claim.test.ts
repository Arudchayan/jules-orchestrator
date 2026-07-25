import { describe, expect, it, vi } from "vitest"

import { claimInboxSession } from "./claim"

describe("claimInboxSession", () => {
  it("writes a claim operator event for the session", async () => {
    const createdAt = new Date("2026-07-25T06:00:00.000Z")
    const operatorEvent = {
      create: vi.fn().mockResolvedValue({
        id: "event-1",
        userId: "user-1",
        type: "claim",
        sessionId: "session-1",
        payload: "{\"claimedBy\":\"operator@example.com\"}",
        createdAt,
      }),
    }

    const event = await claimInboxSession({
      prisma: { operatorEvent },
      sessionId: "session-1",
      user: { id: "user-1", email: "operator@example.com" },
    })

    expect(operatorEvent.create).toHaveBeenCalledWith({
      data: {
        type: "claim",
        sessionId: "session-1",
        userId: "user-1",
        payload: "{\"claimedBy\":\"operator@example.com\"}",
      },
    })
    expect(event).toEqual({
      id: "event-1",
      type: "claim",
      sessionId: "session-1",
      userId: "user-1",
      createdAt: "2026-07-25T06:00:00.000Z",
    })
  })

  it("rejects blank session ids", async () => {
    await expect(
      claimInboxSession({
        prisma: { operatorEvent: { create: vi.fn() } },
        sessionId: " ",
        user: { id: "user-1", email: "operator@example.com" },
      }),
    ).rejects.toThrow("sessionId is required")
  })
})
