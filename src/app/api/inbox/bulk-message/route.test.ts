import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/auth";
import { env } from "@/env";
import prisma from "@/lib/db";
import { getServerJulesClientForUser } from "@/modules/jules-bridge/server-key";

import { POST } from "./route";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/env", () => ({
  env: {
    DATABASE_URL: "postgres://mock",
  },
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: { findUnique: vi.fn() },
    julesSessionSnapshot: { findMany: vi.fn() },
    session: { findMany: vi.fn() },
    teamMember: { findMany: vi.fn() },
    operatorEvent: { create: vi.fn() },
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    child: () => ({ error: vi.fn() }),
  },
}));

vi.mock("@/modules/jules-bridge/server-key", () => ({
  getServerJulesClientForUser: vi.fn(),
}));

const sendMessage = vi.fn();

function request(body: unknown) {
  return new Request("http://localhost/api/inbox/bulk-message", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

describe("POST /api/inbox/bulk-message", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.DATABASE_URL = "postgres://mock";
    sendMessage.mockResolvedValue({});
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    });
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      email: "operator@example.com",
    } as never);
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([]);
    vi.mocked(prisma.session.findMany).mockResolvedValue([]);
    vi.mocked(prisma.teamMember.findMany).mockResolvedValue([]);
    vi.mocked(getServerJulesClientForUser).mockResolvedValue({ sendMessage } as never);
    vi.mocked(prisma.operatorEvent.create).mockResolvedValue({
      id: "event-1",
      type: "bulk_reply",
      sessionId: null,
      userId: "user-1",
      payload: "{}",
      createdAt: new Date("2026-07-25T06:00:00.000Z"),
    } as never);
  });

  it("rejects unauthenticated requests", async () => {
    vi.mocked(auth).mockResolvedValue(null);

    const response = await POST(request({ cardIds: ["a"], body: "hello" }));
    expect(response.status).toBe(401);
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("rejects invalid payloads", async () => {
    for (const body of [
      { cardIds: [], body: "hello" },
      { cardIds: ["a"], body: " " },
      { cardIds: Array.from({ length: 51 }, (_, index) => `card-${index}`), body: "hello" },
    ]) {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
    }
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("returns 503 when no server Jules client is configured", async () => {
    vi.mocked(getServerJulesClientForUser).mockResolvedValue(null);

    const response = await POST(request({ cardIds: ["a"], body: "hello" }));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ error: expect.any(String) });
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("fans out over the server client and writes one bulk_reply event", async () => {
    const response = await POST(request({ cardIds: ["a", "b"], body: "Ship it" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, successCount: 2, failureCount: 0, persisted: true });
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(sendMessage).toHaveBeenCalledWith("sessions/a", "Ship it");
    expect(sendMessage).toHaveBeenCalledWith("sessions/b", "Ship it");
    expect(prisma.operatorEvent.create).toHaveBeenCalledTimes(1);
    expect(prisma.operatorEvent.create).toHaveBeenCalledWith({
      data: {
        type: "bulk_reply",
        sessionId: null,
        userId: "user-1",
        payload: expect.stringContaining('"successCount":2'),
      },
    });
    expect(body.eventId).toBe("event-1");
  });

  it("reports per-card failures without failing the request", async () => {
    sendMessage.mockRejectedValueOnce(new Error("jules exploded"));

    const response = await POST(request({ cardIds: ["a", "b"], body: "Ship it" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, successCount: 1, failureCount: 1 });
    expect(body.results).toEqual([
      { cardId: "a", ok: false, error: "jules exploded" },
      { cardId: "b", ok: true },
    ]);
    expect(prisma.operatorEvent.create).toHaveBeenCalledTimes(1);
  });

  it("rejects cards owned by another operator without a shared team", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([
      { julesSessionId: "a", userId: "user-2" },
    ]);
    vi.mocked(prisma.teamMember.findMany).mockImplementation(async (args) => {
      if (args?.where?.userId === "user-1") return [{ teamId: "team-1" }];
      return [{ teamId: "team-2" }];
    });

    const response = await POST(request({ cardIds: ["a"], body: "Ship it" }));
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body).toMatchObject({ deniedIds: ["a"] });
    expect(sendMessage).not.toHaveBeenCalled();
    expect(prisma.operatorEvent.create).not.toHaveBeenCalled();
  });

  it("allows cards when operators share a team", async () => {
    vi.mocked(prisma.julesSessionSnapshot.findMany).mockResolvedValue([
      { julesSessionId: "a", userId: "user-2" },
    ]);
    vi.mocked(prisma.teamMember.findMany).mockResolvedValue([{ teamId: "team-1" }]);

    const response = await POST(request({ cardIds: ["a"], body: "Ship it" }));

    expect(response.status).toBe(200);
    expect(sendMessage).toHaveBeenCalledWith("sessions/a", "Ship it");
  });

  it("fans out without authz or events when no database is configured", async () => {
    env.DATABASE_URL = undefined;

    const response = await POST(request({ cardIds: ["a"], body: "Ship it" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, successCount: 1, persisted: false, eventId: null });
    expect(prisma.julesSessionSnapshot.findMany).not.toHaveBeenCalled();
    expect(prisma.operatorEvent.create).not.toHaveBeenCalled();
  });
});
