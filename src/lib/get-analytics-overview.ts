import prisma from "@/lib/db";
import {
  calculateSessionMetrics,
  type AnalyticsResult,
  type SessionSummary,
} from "@/lib/analytics";

export type AnalyticsOverviewPayload = AnalyticsResult & {
  period: {
    days: number;
    startDate: string;
    endDate: string;
  };
  integrationEvents: Record<string, number>;
  workflows: {
    total: number;
    completed: number;
    failed: number;
    running: number;
  };
};

/**
 * Shared analytics aggregation for the API route and RSC analytics page.
 */
export async function getAnalyticsOverview(days: number): Promise<AnalyticsOverviewPayload> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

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

  const metrics: AnalyticsResult = calculateSessionMetrics(sessions, days);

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

  const eventsByType = integrationEventGroups.reduce<Record<string, number>>((acc, group) => {
    acc[group.eventType] = group._count.eventType;
    return acc;
  }, {});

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

  let totalWorkflowRuns = 0;
  let workflowsCompleted = 0;
  let workflowsFailed = 0;
  let workflowsRunning = 0;

  for (const group of workflowRunGroups) {
    totalWorkflowRuns += group._count.status;
    if (group.status === "completed") workflowsCompleted = group._count.status;
    if (group.status === "failed") workflowsFailed = group._count.status;
    if (group.status === "running") workflowsRunning = group._count.status;
  }

  const workflowMetrics = {
    total: totalWorkflowRuns,
    completed: workflowsCompleted,
    failed: workflowsFailed,
    running: workflowsRunning,
  };

  return {
    ...metrics,
    period: {
      days,
      startDate: startDate.toISOString(),
      endDate: new Date().toISOString(),
    },
    integrationEvents: eventsByType,
    workflows: workflowMetrics,
  };
}
