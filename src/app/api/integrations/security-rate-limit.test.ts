import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "./route";
import { NextRequest } from "next/server";
import * as rateLimit from "@/lib/rate-limit";
import * as auth from "@/auth";

// Mock dependencies
vi.mock("@/lib/db", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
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
  });

  it("should verify user-based rate limiting is applied", async () => {
    // Mock authenticated session
    vi.mocked(auth.auth).mockResolvedValue({
      user: { email: "test@example.com", id: "user-123" },
      expires: "2025-01-01",
    });

    const req = new NextRequest("http://localhost/api/integrations");

    // Call the API
    await GET(req);

    // Verify rate limit checks
    // We expect IP-based check
    expect(rateLimit.checkRateLimit).toHaveBeenCalledWith(
      expect.stringContaining("integrations:get:127.0.0.1"),
      expect.any(Object)
    );

    // We ALSO expect User-based check
    expect(rateLimit.checkRateLimit).toHaveBeenCalledWith(
      expect.stringContaining("integrations:get:user:user-123"),
      expect.any(Object)
    );
  });

  it("should block request if user-based rate limit is exceeded", async () => {
    // Mock authenticated session
    vi.mocked(auth.auth).mockResolvedValue({
      user: { email: "spammer@example.com", id: "user-spammer" },
      expires: "2025-01-01",
    });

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
