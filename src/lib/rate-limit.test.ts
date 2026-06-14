import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  checkRateLimit,
  resetRateLimit,
  getClientIp,
  rateLimitHeaders,
  combineRateLimits,
  RATE_LIMITS,
} from "./rate-limit";

describe("rate-limit", () => {
  beforeEach(() => {
    resetRateLimit();
  });

  describe("checkRateLimit", () => {
    it("allows requests within limit", () => {
      const result = checkRateLimit("test-user", { maxRequests: 5, windowMs: 60000 });

      expect(result.success).toBe(true);
      expect(result.remaining).toBe(4);
    });

    it("tracks requests across calls", () => {
      const config = { maxRequests: 3, windowMs: 60000 };

      const r1 = checkRateLimit("test-user", config);
      const r2 = checkRateLimit("test-user", config);
      const r3 = checkRateLimit("test-user", config);

      expect(r1.remaining).toBe(2);
      expect(r2.remaining).toBe(1);
      expect(r3.remaining).toBe(0);
    });

    it("blocks requests over limit", () => {
      const config = { maxRequests: 2, windowMs: 60000 };

      checkRateLimit("test-user", config);
      checkRateLimit("test-user", config);
      const result = checkRateLimit("test-user", config);

      expect(result.success).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.retryAfter).toBeGreaterThan(0);
    });

    it("isolates different identifiers", () => {
      const config = { maxRequests: 2, windowMs: 60000 };

      checkRateLimit("user-a", config);
      checkRateLimit("user-a", config);

      // user-b should still have full quota
      const result = checkRateLimit("user-b", config);
      expect(result.success).toBe(true);
      expect(result.remaining).toBe(1);
    });

    it("uses default config when not provided", () => {
      const result = checkRateLimit("default-test");

      expect(result.success).toBe(true);
      expect(result.remaining).toBe(59); // default is 60
    });
  });

  describe("resetRateLimit", () => {
    it("resets specific identifier", () => {
      const config = { maxRequests: 2, windowMs: 60000 };

      checkRateLimit("user-to-reset", config);
      checkRateLimit("user-to-reset", config);

      resetRateLimit("user-to-reset");

      const result = checkRateLimit("user-to-reset", config);
      expect(result.success).toBe(true);
      expect(result.remaining).toBe(1);
    });

    it("resets all identifiers when no argument", () => {
      checkRateLimit("user-1");
      checkRateLimit("user-2");

      resetRateLimit();

      const r1 = checkRateLimit("user-1");
      const r2 = checkRateLimit("user-2");

      expect(r1.remaining).toBe(59);
      expect(r2.remaining).toBe(59);
    });
  });

  describe("getClientIp", () => {
    it("extracts IP from x-forwarded-for", () => {
      const headers = new Headers();
      headers.set("x-forwarded-for", "192.168.1.1, 10.0.0.1");

      const ip = getClientIp(headers);
      // Should pick the last IP (trusted proxy)
      expect(ip).toBe("10.0.0.1");
    });

    it("extracts IP from x-real-ip", () => {
      const headers = new Headers();
      headers.set("x-real-ip", "10.0.0.2");

      const ip = getClientIp(headers);
      expect(ip).toBe("10.0.0.2");
    });

    it("extracts IP from cf-connecting-ip (Cloudflare)", () => {
      const headers = new Headers();
      headers.set("cf-connecting-ip", "172.16.0.1");

      const ip = getClientIp(headers);
      expect(ip).toBe("172.16.0.1");
    });

    it("returns unknown when no IP header present", () => {
      const headers = new Headers();

      const ip = getClientIp(headers);
      expect(ip).toBe("unknown");
    });

    it("prefers x-real-ip over x-forwarded-for", () => {
      const headers = new Headers();
      headers.set("x-forwarded-for", "1.1.1.1");
      headers.set("x-real-ip", "2.2.2.2");
      headers.set("cf-connecting-ip", "3.3.3.3");

      const ip = getClientIp(headers);
      expect(ip).toBe("2.2.2.2");
    });

    it("prioritizes NextRequest.ip", () => {
      // Mock NextRequest-like object
      const req = {
        ip: "127.0.0.1",
        headers: new Headers(),
      } as unknown as NextRequest;

      const ip = getClientIp(req);
      expect(ip).toBe("127.0.0.1");
    });

    it("falls back to headers if NextRequest.ip is missing", () => {
      // Mock NextRequest-like object without ip
      const req = {
        headers: new Headers(),
      } as unknown as NextRequest;
      req.headers.set("x-real-ip", "10.0.0.5");

      const ip = getClientIp(req);
      expect(ip).toBe("10.0.0.5");
    });
  });

  describe("rateLimitHeaders", () => {
    it("includes remaining and reset time", () => {
      const result = {
        success: true,
        remaining: 45,
        resetTime: Date.now() + 30000,
      };

      const headers = rateLimitHeaders(result);

      expect(headers["X-RateLimit-Remaining"]).toBe("45");
      expect(headers["X-RateLimit-Reset"]).toBeDefined();
    });

    it("includes Retry-After when blocked", () => {
      const result = {
        success: false,
        remaining: 0,
        resetTime: Date.now() + 30000,
        retryAfter: 30,
      };

      const headers = rateLimitHeaders(result);

      expect(headers["Retry-After"]).toBe("30");
    });

    it("omits Retry-After when not blocked", () => {
      const result = {
        success: true,
        remaining: 10,
        resetTime: Date.now() + 30000,
      };

      const headers = rateLimitHeaders(result);

      expect(headers["Retry-After"]).toBeUndefined();
    });
  });

  describe("RATE_LIMITS presets", () => {
    it("has stricter limits for auth", () => {
      expect(RATE_LIMITS.auth.maxRequests).toBeLessThan(RATE_LIMITS.api.maxRequests);
    });

    it("has stricter limits for writes than reads", () => {
      expect(RATE_LIMITS.write.maxRequests).toBeLessThan(RATE_LIMITS.api.maxRequests);
    });
  });

  describe("combineRateLimits", () => {
    it("returns the most restrictive successful result", () => {
      const r1 = { success: true, remaining: 10, resetTime: 1000 };
      const r2 = { success: true, remaining: 5, resetTime: 2000 };

      const result = combineRateLimits(r1, r2);
      expect(result).toBe(r2);
    });

    it("returns failure if one fails", () => {
      const r1 = { success: true, remaining: 10, resetTime: 1000 };
      const r2 = { success: false, remaining: 0, resetTime: 2000, retryAfter: 30 };

      const result = combineRateLimits(r1, r2);
      expect(result.success).toBe(false);
      expect(result.retryAfter).toBe(30);
    });

    it("returns failure with max retry if both fail", () => {
      const r1 = { success: false, remaining: 0, resetTime: 1000, retryAfter: 10 };
      const r2 = { success: false, remaining: 0, resetTime: 2000, retryAfter: 30 };

      const result = combineRateLimits(r1, r2);
      expect(result.success).toBe(false);
      expect(result.retryAfter).toBe(30);
    });
  });
});
