// In-memory rate limiter for API routes
// For production, consider using Redis-based rate limiting

import { NextRequest } from "next/server";

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

interface RateLimitConfig {
  windowMs: number;  // Time window in milliseconds
  maxRequests: number;  // Max requests per window
}

const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 60 * 1000,  // 1 minute
  maxRequests: 60,  // 60 requests per minute
};

// Store for rate limit entries (IP -> entry)
const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup old entries periodically
const CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 minutes
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

function startCleanup() {
  if (cleanupTimer) return;
  cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore.entries()) {
      if (now > entry.resetTime) {
        rateLimitStore.delete(key);
      }
    }
  }, CLEANUP_INTERVAL);
  cleanupTimer.unref?.();
}

// Note: Timer cleanup handled in startCleanup function
// The timer won't block process exit as it only runs when active

interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
}

export function checkRateLimit(
  identifier: string,
  config: Partial<RateLimitConfig> = {}
): RateLimitResult {
  startCleanup();

  const { windowMs, maxRequests } = { ...DEFAULT_CONFIG, ...config };
  const now = Date.now();

  let entry = rateLimitStore.get(identifier);

  // If no entry or window expired, create new entry
  if (!entry || now > entry.resetTime) {
    entry = {
      count: 1,
      resetTime: now + windowMs,
    };
    rateLimitStore.set(identifier, entry);
    return {
      success: true,
      remaining: maxRequests - 1,
      resetTime: entry.resetTime,
    };
  }

  // Increment count
  entry.count++;

  // Check if over limit
  if (entry.count > maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    return {
      success: false,
      remaining: 0,
      resetTime: entry.resetTime,
      retryAfter,
    };
  }

  return {
    success: true,
    remaining: maxRequests - entry.count,
    resetTime: entry.resetTime,
  };
}

// Helper to combine rate limits (taking the most restrictive)
export function combineRateLimits(
  r1: RateLimitResult,
  r2: RateLimitResult
): RateLimitResult {
  if (!r1.success || !r2.success) {
    return {
      success: false,
      remaining: 0,
      resetTime: Math.max(r1.resetTime, r2.resetTime),
      retryAfter: Math.max(r1.retryAfter || 0, r2.retryAfter || 0),
    };
  }

  // Both success, pick the one with fewer remaining
  if (r1.remaining < r2.remaining) {
    return r1;
  }
  return r2;
}

// Get client IP from request or headers
export function getClientIp(req: NextRequest | Headers): string {
  // 1. Try Next.js request IP (most reliable if available)
  // We use a type guard to check if it's a NextRequest
  if ("ip" in req) {
    const reqWithIp = req as unknown as { ip?: string };
    if (reqWithIp.ip) return reqWithIp.ip;
  }

  const headers = "headers" in req ? (req as NextRequest).headers : (req as Headers);

  // 2. Try x-real-ip (standard for Vercel/Cloudflare, hard to spoof if proxy sets it)
  const realIp = headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }

  // 3. Try cf-connecting-ip (Cloudflare)
  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp) {
    return cfIp;
  }

  // 4. Fallback to x-forwarded-for
  // Note: we take the last IP in the list as it's the one appended by the immediate proxy.
  // Taking the first IP allows spoofing if the client sends a fake X-Forwarded-For header.
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const ips = forwardedFor.split(",");
    return ips[ips.length - 1].trim();
  }

  // Fallback - in local dev, we won't have IP
  return "unknown";
}

// Rate limit configurations for different endpoints
export const RATE_LIMITS = {
  // Strict limits for auth-related endpoints
  auth: { windowMs: 15 * 60 * 1000, maxRequests: 10 },  // 10 per 15 min

  // Webhook endpoints (external calls)
  webhook: { windowMs: 60 * 1000, maxRequests: 100 },  // 100 per min

  // API endpoints (authenticated users)
  api: { windowMs: 60 * 1000, maxRequests: 120 },  // 120 per min

  // Write operations
  write: { windowMs: 60 * 1000, maxRequests: 30 },  // 30 per min

  // Search/query operations
  search: { windowMs: 60 * 1000, maxRequests: 60 },  // 60 per min
} as const;

// Helper to create rate limit response headers
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetTime / 1000)),
  };

  if (!result.success && result.retryAfter) {
    headers["Retry-After"] = String(result.retryAfter);
  }

  return headers;
}

// Reset rate limit for testing
export function resetRateLimit(identifier?: string): void {
  if (identifier) {
    rateLimitStore.delete(identifier);
  } else {
    rateLimitStore.clear();
  }
}
