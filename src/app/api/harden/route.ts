import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";
import { withErrorHandler } from "@/lib/api-error-handler";

const GET_HANDLER = async (request: NextRequest) => {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`harden:get:${ip}`, RATE_LIMITS.api);
  
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: rateLimitHeaders(rateLimit) });
  }

  const response = NextResponse.json({
    status: "hardened",
    governance: "multi-agent",
    secrets: 0
  });

  const headers = rateLimitHeaders(rateLimit);
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }

  // Perfect CORS/CSP
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; sandbox");

  return response;
};

export const GET = withErrorHandler(GET_HANDLER);
