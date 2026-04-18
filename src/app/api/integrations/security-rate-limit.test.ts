import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "./route";
import { NextRequest } from "next/server";
import * as rateLimit from "@/lib/rate-limit";
import { auth } from "@/auth";
import prisma from "@/lib/db";

const envMock = {
  NODE_ENV: "test" as const,
  E2E_BYPASS_AUTH: undefined as string | undefined,
};
vi.mock("@/env", () => ({
  get env() {
    return envMock;
  },
}));

// Mock dependencies
vi.mock("@/lib/db", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    integration: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof rateLimit>();
  return {
    ...actual,
    checkRateLimit: vi.fn().mockReturnValue({ success: true, remaining: 10, resetTime: Date.now() + 60000 }),
    getClientIp: vi.fn().mockReturnValue("127.0.0.1"),
  };
});

describe("Integrations API Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envMock.E2E_BYPASS_AUTH = undefined;
    vi.mocked(prisma.integration.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-123",
      email: "test@example.com",
      teamMemberships: [],
    } as never);
  });

  it("should verify user-based rate limiting is applied", async () => {
    // Mock authenticated session
    vi.mocked(auth).mockResolvedValue({
      user: { email: "test@example.com", id: "session-subject" },
      expires: "2025-01-01",
    } as never);

    const req = new NextRequest("http://localhost/api/integrations");

    // Call the API
    await GET(req);

    // Verify rate limit checks
    // We expect IP-based check
    expect(rateLimit.checkRateLimit).toHaveBeenCalledWith(
      expect.stringContaining("integrations:get:127.0.0.1"),
      expect.any(Object)
    );

    // User-based check uses Prisma user id
    expect(rateLimit.checkRateLimit).toHaveBeenCalledWith(
      expect.stringContaining("integrations:get:user:user-123"),
      expect.any(Object)
    );
  });

  it("should block request if user-based rate limit is exceeded", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-spammer",
      email: "spammer@example.com",
      teamMemberships: [],
    } as never);

    // Mock authenticated session
    vi.mocked(auth).mockResolvedValue({
      user: { email: "spammer@example.com", id: "session-subject" },
      expires: "2025-01-01",
    } as never);

    // Mock checkRateLimit to fail for this user
    vi.mocked(rateLimit.checkRateLimit).mockImplementation((identifier) => {
      if (identifier.includes("user-spammer")) {
        return { success: false, remaining: 0, resetTime: Date.now() + 60000, retryAfter: 60 };
      }
      return { success: true, remaining: 10, resetTime: Date.now() + 60000 };
    });

    const req = new NextRequest("http://localhost/api/integrations");

    // Call the API
    const response = await GET(req);

    // Verify blocked
    expect(response.status).toBe(429);
    const data = await response.json();
    expect(data.error).toBe("Too many requests");
  });
});
