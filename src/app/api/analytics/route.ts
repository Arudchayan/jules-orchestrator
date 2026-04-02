// Analytics API
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/db";
import { calculateSessionMetrics, SessionSummary } from "@/lib/analytics";
import { withErrorHandler } from "@/lib/api-error-handler";
import { env } from "@/env";
import { logger } from "@/lib/logger";


// GET /api/analytics - Get analytics overview
async function GET_HANDLER(request: NextRequest) {
  try {
    const session = await auth();
    if (!session && env.E2E_BYPASS_AUTH !== "true") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const searchParams = request.nextUrl.searchParams;
    const days = parseInt(searchParams.get("days") || "30", 10);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Get session counts
    const sessions: SessionSummary[] = await prisma.session.findMany({
      where: {
        createdAt: {
          gte: startDate,
        },
      },
      select: {
        id: true,
        state: true,
        createdAt: true,
        completedAt: true,
        triggeredBy: true,
        tokensUsed: true,
        estimatedCost: true,
        prUrl: true,
      },
    });

    // Calculate metrics using optimized logic
    const { sessions: sessionMetrics, usage, byTrigger, dailyBreakdown } = calculateSessionMetrics(sessions, days);

    // Get integration events with optimized grouping (avoids fetching all records)
    const integrationEventGroups = await prisma.integrationEvent.groupBy({
      by: ["eventType"],
      where: {
        createdAt: {
          gte: startDate,
        },
      },
      _count: {
        eventType: true,
      },
    });

    const eventsByType = integrationEventGroups.reduce<Record<string, number>>(
      (acc, group) => {
        acc[group.eventType] = group._count.eventType;
        return acc;
      },
      {} as Record<string, number>
    );

    // Get workflow runs with optimized grouping
    const workflowRunGroups = await prisma.workflowRun.groupBy({
      by: ["status"],
      where: {
        startedAt: {
          gte: startDate,
        },
      },
      _count: {
        status: true,
      },
    });

    const workflowMetrics = workflowRunGroups.reduce(
      (acc, group) => {
        const count = group._count.status;
        acc.total += count;
        if (group.status === "completed") acc.completed = count;
        else if (group.status === "failed") acc.failed = count;
        else if (group.status === "running") acc.running = count;
        return acc;
      },
      { total: 0, completed: 0, failed: 0, running: 0 }
    );

    return NextResponse.json({
      period: {
        days,
        startDate: startDate.toISOString(),
        endDate: new Date().toISOString(),
      },
      sessions: sessionMetrics,
      usage,
      byTrigger,
      dailyBreakdown,
      integrationEvents: eventsByType,
      workflows: workflowMetrics,
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch analytics:");
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}

export const GET = withErrorHandler(GET_HANDLER);
