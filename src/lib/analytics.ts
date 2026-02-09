export interface SessionSummary {
  id: string;
  state: string;
  createdAt: Date;
  completedAt: Date | null;
  triggeredBy: string | null;
  tokensUsed: number | null;
  estimatedCost: number | null;
  prUrl: string | null;
}

export interface AnalyticsResult {
  sessions: {
    total: number;
    active: number;
    completed: number;
    failed: number;
    successRate: number;
    avgDurationSeconds: number;
    prsCreated: number;
  };
  usage: {
    totalTokens: number;
    estimatedCost: number;
    spikeDays: number;
  };
  byTrigger: Record<string, number>;
  dailyBreakdown: {
    date: string;
    created: number;
    completed: number;
    failed: number;
    prs: number;
    tokensUsed: number;
    estimatedCost: number;
    usageSpike: boolean;
  }[];
}

// Optimized helper to avoid slow toISOString() calls
// Returns YYYY-MM-DD string
function toISODateString(date: Date): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return `${year}-${month < 10 ? '0' + month : month}-${day < 10 ? '0' + day : day}`;
}

export function calculateSessionMetrics(
  sessions: SessionSummary[],
  days: number,
  now: Date = new Date()
): AnalyticsResult {
  let totalSessions = 0;
  let activeSessions = 0;
  let completedSessions = 0;
  let failedSessions = 0;
  let prsCreated = 0;
  let totalTokens = 0;
  let totalCost = 0;
  let totalDuration = 0;
  let completedWithDurationCount = 0;
  const byTrigger: Record<string, number> = {};

  // Initialize daily breakdown
  const dailyData: Record<
    string,
    {
      date: string;
      created: number;
      completed: number;
      failed: number;
      prs: number;
      tokensUsed: number;
      estimatedCost: number;
      usageSpike: boolean;
    }
  > = {};

  for (let i = 0; i < days; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    // Optimized: Use manual date string construction
    const dateStr = toISODateString(date);
    dailyData[dateStr] = {
      date: dateStr,
      created: 0,
      completed: 0,
      failed: 0,
      prs: 0,
      tokensUsed: 0,
      estimatedCost: 0,
      usageSpike: false,
    };
  }

  // Single pass loop optimization
  for (const session of sessions) {
    totalSessions++;

    // State counts
    if (session.state === "COMPLETED") {
      completedSessions++;
    } else if (session.state === "FAILED") {
      failedSessions++;
    } else if (
      ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL"].includes(
        session.state
      )
    ) {
      activeSessions++;
    }

    // PRs
    if (session.prUrl) {
      prsCreated++;
    }

    // Usage
    totalTokens += session.tokensUsed || 0;
    totalCost += session.estimatedCost || 0;

    // Trigger
    const trigger = session.triggeredBy || "manual";
    byTrigger[trigger] = (byTrigger[trigger] || 0) + 1;

    // Duration
    if (session.state === "COMPLETED" && session.completedAt) {
      // Optimized: Avoid redundant new Date() if already Date objects
      const start = session.createdAt instanceof Date ? session.createdAt.getTime() : new Date(session.createdAt).getTime();
      const end = session.completedAt instanceof Date ? session.completedAt.getTime() : new Date(session.completedAt).getTime();
      totalDuration += (end - start) / 1000;
      completedWithDurationCount++;
    }

    // Daily breakdown
    // Optimized: Use manual date string construction instead of toISOString().substring(0, 10)
    // session.createdAt is a Date object (or should be treated as one)
    const createdAtDate = session.createdAt instanceof Date ? session.createdAt : new Date(session.createdAt);
    const dateStr = toISODateString(createdAtDate);

    if (dailyData[dateStr]) {
      dailyData[dateStr].created++;
      if (session.state === "COMPLETED") dailyData[dateStr].completed++;
      if (session.state === "FAILED") dailyData[dateStr].failed++;
      if (session.prUrl) dailyData[dateStr].prs++;
      dailyData[dateStr].tokensUsed += session.tokensUsed || 0;
      dailyData[dateStr].estimatedCost += session.estimatedCost || 0;
    }
  }

  const completedOrFailed = completedSessions + failedSessions;
  const successRate =
    completedOrFailed > 0 ? (completedSessions / completedOrFailed) * 100 : 0;
  const avgDuration =
    completedWithDurationCount > 0
      ? totalDuration / completedWithDurationCount
      : 0;

  const averageDailyTokens = days > 0 ? totalTokens / days : 0;
  const averageDailyCost = days > 0 ? totalCost / days : 0;
  const spikeTokenThreshold = Math.max(10000, averageDailyTokens * 2);
  const spikeCostThreshold = Math.max(5, averageDailyCost * 2);

  let spikeDays = 0;
  for (const day of Object.values(dailyData)) {
    day.usageSpike =
      day.tokensUsed >= spikeTokenThreshold ||
      day.estimatedCost >= spikeCostThreshold;
    if (day.usageSpike) {
      spikeDays++;
    }
  }

  const dailyBreakdown = Object.values(dailyData).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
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
      spikeDays,
    },
    byTrigger,
    dailyBreakdown,
  };
}
