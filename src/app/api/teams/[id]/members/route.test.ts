import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/auth";
import prisma from "@/lib/db";

import { PATCH } from "./route";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    teamMember: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  },
}));

describe("PATCH /api/teams/[id]/members", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: {
        id: "admin-user",
        email: "admin@example.com",
        name: "Admin",
        image: null,
      },
    });
    vi.mocked(prisma.teamMember.findFirst).mockResolvedValue({
      id: "membership-admin",
      role: "admin",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      userId: "admin-user",
      teamId: "team-1",
      user: { id: "admin-user", email: "admin@example.com", name: "Admin" },
    } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "target-user" } as never);
  });

  function requestFor(email = "teammate@example.com") {
    return new NextRequest("http://localhost/api/teams/team-1/members", {
      method: "PATCH",
      body: JSON.stringify({ email, role: "operator" }),
    });
  }

  it("rejects adding a new member when a team already has 20 members", async () => {
    vi.mocked(prisma.teamMember.count).mockResolvedValue(20);
    vi.mocked(prisma.teamMember.findUnique).mockResolvedValue(null);

    const response = await PATCH(requestFor(), { params: Promise.resolve({ id: "team-1" }) });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "Teams are limited to 20 members" });
    expect(prisma.teamMember.upsert).not.toHaveBeenCalled();
  });

  it("allows updating an existing member when the team is at the limit", async () => {
    vi.mocked(prisma.teamMember.count).mockResolvedValue(20);
    vi.mocked(prisma.teamMember.findUnique).mockResolvedValue({ id: "member-existing" } as never);
    vi.mocked(prisma.teamMember.upsert).mockResolvedValue({
      id: "member-existing",
      role: "operator",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      userId: "target-user",
      teamId: "team-1",
      user: { id: "target-user", email: "teammate@example.com", name: null },
    } as never);

    const response = await PATCH(requestFor(), { params: Promise.resolve({ id: "team-1" }) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.member.user.email).toBe("teammate@example.com");
    expect(prisma.teamMember.upsert).toHaveBeenCalled();
  });
});
