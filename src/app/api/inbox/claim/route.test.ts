import { describe, expect, it, vi, beforeEach } from "vitest";

import { auth } from "@/auth";
import prisma from "@/lib/db";

import { POST } from "./route";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: { findUnique: vi.fn() },
    operatorEvent: { create: vi.fn() },
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), child: () => ({ error: vi.fn() }) },
}));

function request(body: unknown) {
  return new Request("http://localhost/api/inbox/claim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

const dbUser = { id: "user-1", email: "operator@example.com" };

function claimEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: "event-1",
    type: "claim",
    sessionId: "session-1",
    userId: "user-1",
    createdAt: new Date("2026-09-12T00:00:00.000Z"),
    ...overrides,
  };
}

describe("POST /api/inbox/claim", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    });
    vi.mocked(prisma.user.findUnique).mockResolvedValue(dbUser as never);
    vi.mocked(prisma.operatorEvent.create).mockImplementation(async (args: never) => {
      const data = (args as { data: Record<string, unknown> }).data;
      return claimEvent({ sessionId: data.sessionId, userId: data.userId }) as never;
    });
  });

  it("rejects unauthenticated requests with 401", async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const response = await POST(request({ sessionId: "session-1" }));
    expect(response.status).toBe(401);
    expect(vi.mocked(prisma.operatorEvent.create)).not.toHaveBeenCalled();
  });

  it("rejects invalid payloads with 400", async () => {
    const response = await POST(request({ sessionId: "   " }));
    expect(response.status).toBe(400);
    expect(vi.mocked(prisma.operatorEvent.create)).not.toHaveBeenCalled();
  });

  it("rejects sessions with no matching user row with 401", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    const response = await POST(request({ sessionId: "session-1" }));
    expect(response.status).toBe(401);
  });

  it("claims a session with 201 and trims the id", async () => {
    const response = await POST(request({ sessionId: "  session-1  " }));
    expect(response.status).toBe(201);
    const create = vi.mocked(prisma.operatorEvent.create);
    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0][0]).toMatchObject({
      data: { type: "claim", sessionId: "session-1", userId: "user-1" },
    });
    const body = await response.json();
    expect(body.event).toMatchObject({ type: "claim", sessionId: "session-1" });
  });

  it("latest claim wins: a second claim by another operator also records 201", async () => {
    const first = await POST(request({ sessionId: "session-1" }));
    expect(first.status).toBe(201);

    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-2", email: "teammate@example.com", name: null, image: null },
    });
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-2",
      email: "teammate@example.com",
    } as never);
    const second = await POST(request({ sessionId: "session-1" }));
    expect(second.status).toBe(201);

    // Both claim events are appended; readers resolve the latest by createdAt desc.
    expect(vi.mocked(prisma.operatorEvent.create)).toHaveBeenCalledTimes(2);
    const body = await second.json();
    expect(body.event.userId).toBe("user-2");
  });
});
