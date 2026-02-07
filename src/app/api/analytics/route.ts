// Analytics API
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/db";
import { calculateSessionMetrics, SessionSummary } from "@/lib/analytics";

type IntegrationEventSummary = {
  eventType: string;
};

type WorkflowRunSummary = {
  id: string;
  status: string;
  startedAt: Date;
  completedAt: Date | null;
  triggeredBy: string | null;
};

// GET /api/analytics - Get analytics overview
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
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

    // Get integration events
    const integrationEvents: IntegrationEventSummary[] =
      await prisma.integrationEvent.findMany({
      where: {
        createdAt: {
          gte: startDate,
        },
      },
      select: {
        eventType: true,
      },
    });

    const eventsByType = integrationEvents.reduce<Record<string, number>>(
      (acc, event) => {
        acc[event.eventType] = (acc[event.eventType] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    // Get workflow runs
    const workflowRuns: WorkflowRunSummary[] = await prisma.workflowRun.findMany({
      where: {
        startedAt: {
          gte: startDate,
        },
      },
      select: {
        id: true,
        status: true,
        startedAt: true,
        completedAt: true,
        triggeredBy: true,
      },
    });

    const workflowMetrics = {
      total: workflowRuns.length,
      completed: workflowRuns.filter((r) => r.status === "completed").length,
      failed: workflowRuns.filter((r) => r.status === "failed").length,
      running: workflowRuns.filter((r) => r.status === "running").length,
    };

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
    console.error("Failed to fetch analytics:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}
