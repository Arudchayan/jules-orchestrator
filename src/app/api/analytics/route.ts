import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getAnalyticsOverview } from "@/lib/analytics";
import { logger } from "@/lib/logger";

// GET /api/analytics
async function GET_HANDLER(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const days = parseInt(searchParams.get("days") || "30", 10);

    const payload = await getAnalyticsOverview(days);
    return NextResponse.json(payload);
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch analytics:");
    return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 });
  }
}

export const GET = GET_HANDLER;
