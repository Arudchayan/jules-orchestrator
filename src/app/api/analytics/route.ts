// Analytics API
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { env } from "@/env";
import { logger } from "@/lib/logger";
import { getAnalyticsOverview } from "@/lib/get-analytics-overview";
import { withErrorHandler } from "@/lib/api-error-handler";

// GET /api/analytics - Get analytics overview
async function GET_HANDLER(request: NextRequest) {
  try {
    const session = await auth();
    if (!session && env.E2E_BYPASS_AUTH !== "true") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const searchParams = request.nextUrl.searchParams;
    const days = parseInt(searchParams.get("days") || "30", 10);

    const payload = await getAnalyticsOverview(days);
    return NextResponse.json(payload);
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch analytics:");
    return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 });
  }
}

export const GET = withErrorHandler(GET_HANDLER);
