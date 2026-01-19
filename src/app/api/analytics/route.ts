// Analytics API
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/db";

type SessionSummary = {
  id: string;
  state: string;
  createdAt: Date;
  completedAt: Date | null;
  triggeredBy: string | null;
  tokensUsed: number | null;
  estimatedCost: number | null;
  prUrl: string | null;
};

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

    // Calculate metrics
    const totalSessions = sessions.length;
    const completedSessions = sessions.filter((s) => s.state === "COMPLETED").length;
    const failedSessions = sessions.filter((s) => s.state === "FAILED").length;
    const activeSessions = sessions.filter((s) =>
      ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL"].includes(s.state)
    ).length;
    const prsCreated = sessions.filter((s) => s.prUrl).length;

    // Success rate
    const completedOrFailed = completedSessions + failedSessions;
    const successRate = completedOrFailed > 0 ? (completedSessions / completedOrFailed) * 100 : 0;

    // Calculate average duration for completed sessions
    const durations = sessions
      .filter((s) => s.state === "COMPLETED" && s.completedAt)
      .map((s) => {
        const start = new Date(s.createdAt).getTime();
        const end = new Date(s.completedAt!).getTime();
        return (end - start) / 1000; // seconds
      });
    const avgDuration =
      durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;

    // Token usage and cost
    const totalTokens = sessions.reduce((sum, s) => sum + (s.tokensUsed || 0), 0);
    const totalCost = sessions.reduce((sum, s) => sum + (s.estimatedCost || 0), 0);

    // By trigger type
    const byTrigger = sessions.reduce(
      (acc: Record<string, number>, s) => {
        const trigger = s.triggeredBy || "manual";
        acc[trigger] = (acc[trigger] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    // Daily breakdown
    const dailyData: Record<
      string,
      {
        date: string;
        created: number;
        completed: number;
        failed: number;
        prs: number;
      }
    > = {};

    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];
      dailyData[dateStr] = { date: dateStr, created: 0, completed: 0, failed: 0, prs: 0 };
    }

    for (const session of sessions) {
      const dateStr = new Date(session.createdAt).toISOString().split("T")[0];
      if (dailyData[dateStr]) {
        dailyData[dateStr].created++;
        if (session.state === "COMPLETED") dailyData[dateStr].completed++;
        if (session.state === "FAILED") dailyData[dateStr].failed++;
        if (session.prUrl) dailyData[dateStr].prs++;
      }
    }

    const dailyBreakdown = Object.values(dailyData).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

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
      sessions: {
        total: totalSessions,
        active: activeSessions,
        completed: completedSessions,
        failed: failedSessions,
        successRate: Math.round(successRate * 10) / 10,
        avgDurationSeconds: Math.round(avgDuration),
        prsCreated,
      },
      usage: {
        totalTokens,
        estimatedCost: Math.round(totalCost * 100) / 100,
      },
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
