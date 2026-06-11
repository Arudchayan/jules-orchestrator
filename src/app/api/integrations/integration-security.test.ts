
import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET as GET_ONE, PATCH, DELETE } from "@/app/api/integrations/[id]/route";
import prisma from "@/lib/db";
import { auth } from "@/auth";
import { NextRequest } from "next/server";

// Mock dependencies
vi.mock("@/lib/db", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    integration: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/security", () => ({
  sanitizeConfig: vi.fn((config) => config),
  getCachedConfig: vi.fn((integration: { config: string }) => {
    try { return JSON.parse(integration.config); } catch { return integration.config; }
  }),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(() => ({ success: true, remaining: 10, resetTime: 0 })),
  getClientIp: vi.fn(() => "127.0.0.1"),
  RATE_LIMITS: { api: {}, write: {} },
  rateLimitHeaders: vi.fn(() => ({})),
}));

describe("Integration API Security", () => {
  const mockUser = {
    id: "user-1",
    email: "user@example.com",
    teamMemberships: [{ teamId: "team-1" }],
  };

  const publicIntegration = {
    id: "integration-public",
    userId: null,
    teamId: null,
    config: "{}",
  };

  const otherTeamIntegration = {
    id: "integration-other-team",
    userId: null,
    teamId: "team-2", // User is not in team-2
    config: "{}",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (auth as any).mockResolvedValue({ user: { email: mockUser.email } });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (prisma.user.findUnique as any).mockResolvedValue(mockUser);
  });

  describe("GET /api/integrations/[id]", () => {
    it("should allow reading public integration", async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (prisma.integration.findUnique as any).mockResolvedValue(publicIntegration);
      const req = new NextRequest("http://localhost/api/integrations/integration-public");
      const params = Promise.resolve({ id: "integration-public" });
      const response = await GET_ONE(req, { params });
      expect(response.status).toBe(200);
    });

    it("should deny reading other team's integration (VULNERABILITY CHECK)", async () => {
      // This integration has no userId (so it looks public to vulnerable code)
      // but belongs to team-2 (which user is not in).
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (prisma.integration.findUnique as any).mockResolvedValue(otherTeamIntegration);

      const req = new NextRequest("http://localhost/api/integrations/integration-other-team");
      const params = Promise.resolve({ id: "integration-other-team" });

      const response = await GET_ONE(req, { params });

      // If secure, should be 403. If vulnerable, 200.
      // We assert expected secure behavior
      expect(response.status).toBe(403);
    });
  });

  describe("PATCH /api/integrations/[id]", () => {
    it("should deny updating public integration (VULNERABILITY CHECK)", async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (prisma.integration.findFirst as any).mockResolvedValue(null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (prisma.integration.findUnique as any).mockResolvedValue(publicIntegration);

      const req = new NextRequest("http://localhost/api/integrations/integration-public", {
        method: "PATCH",
        body: JSON.stringify({ name: "Hacked" }),
      });
      const params = Promise.resolve({ id: "integration-public" });

      const response = await PATCH(req, { params });

      // If secure, should be 403. If vulnerable, 200.
      expect(response.status).toBe(403);
    });
  });

  describe("DELETE /api/integrations/[id]", () => {
    it("should deny deleting public integration (VULNERABILITY CHECK)", async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (prisma.integration.deleteMany as any).mockResolvedValue({ count: 0 });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (prisma.integration.findUnique as any).mockResolvedValue(publicIntegration);

      const req = new NextRequest("http://localhost/api/integrations/integration-public");
      const params = Promise.resolve({ id: "integration-public" });

      const response = await DELETE(req, { params });

      expect(response.status).toBe(403);
    });
  });
});
