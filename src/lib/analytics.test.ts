import { calculateSessionMetrics, SessionSummary } from "./analytics";
import { describe, it, expect } from "vitest";

describe("calculateSessionMetrics", () => {
  const now = new Date("2024-01-31T12:00:00.000Z");

  const createSession = (
    id: string,
    state: string,
    daysAgo: number,
    durationSeconds?: number,
    triggeredBy: string | null = null,
    tokensUsed: number | null = null,
    prUrl: string | null = null
  ): SessionSummary => {
    const createdAt = new Date(now);
    createdAt.setDate(createdAt.getDate() - daysAgo);

    let completedAt: Date | null = null;
    if (durationSeconds !== undefined) {
      completedAt = new Date(createdAt.getTime() + durationSeconds * 1000);
    }

    return {
      id,
      state,
      createdAt,
      completedAt,
      triggeredBy,
      tokensUsed,
      estimatedCost: tokensUsed ? tokensUsed * 0.0001 : null,
      prUrl,
    };
  };

  it("should calculate metrics correctly for empty sessions", () => {
    const result = calculateSessionMetrics([], 7, now);

    expect(result.sessions.total).toBe(0);
    expect(result.sessions.active).toBe(0);
    expect(result.sessions.completed).toBe(0);
    expect(result.sessions.failed).toBe(0);
    expect(result.sessions.successRate).toBe(0);
    expect(result.sessions.avgDurationSeconds).toBe(0);
    expect(result.sessions.prsCreated).toBe(0);
    expect(result.usage.totalTokens).toBe(0);
    expect(result.usage.estimatedCost).toBe(0);
    expect(result.usage.spikeDays).toBe(0);
    expect(result.byTrigger).toEqual({});
    expect(result.dailyBreakdown).toHaveLength(7);
  });

  it("should calculate metrics correctly for mixed sessions", () => {
    const sessions: SessionSummary[] = [
      createSession("1", "COMPLETED", 0, 60, "manual", 1000, "http://pr/1"),
      createSession("2", "COMPLETED", 1, 120, "webhook", 2000),
      createSession("3", "FAILED", 2, undefined, "scheduler", 500),
      createSession("4", "IN_PROGRESS", 0, undefined, "manual"),
      createSession("5", "QUEUED", 3, undefined, "manual"),
    ];

    const result = calculateSessionMetrics(sessions, 7, now);

    expect(result.sessions.total).toBe(5);
    expect(result.sessions.completed).toBe(2);
    expect(result.sessions.failed).toBe(1);
    expect(result.sessions.active).toBe(2); // IN_PROGRESS + QUEUED
    expect(result.sessions.prsCreated).toBe(1);

    // Success rate: 2 completed / (2 completed + 1 failed) = 66.66%
    expect(result.sessions.successRate).toBeCloseTo(66.7, 1);

    // Avg duration: (60 + 120) / 2 = 90
    expect(result.sessions.avgDurationSeconds).toBe(90);

    // Usage
    expect(result.usage.totalTokens).toBe(3500);
    expect(result.usage.estimatedCost).toBeCloseTo(0.35, 2);
    expect(result.usage.spikeDays).toBe(0);

    // Triggers
    expect(result.byTrigger).toEqual({
      manual: 3,
      webhook: 1,
      scheduler: 1,
    });
  });

  it("should handle null values correctly", () => {
    const sessions: SessionSummary[] = [
      createSession("1", "COMPLETED", 0, 60, null, null, null),
    ];

    const result = calculateSessionMetrics(sessions, 7, now);

    expect(result.sessions.total).toBe(1);
    expect(result.usage.totalTokens).toBe(0);
    expect(result.usage.estimatedCost).toBe(0);
    expect(result.usage.spikeDays).toBe(0);
    expect(result.byTrigger).toEqual({ manual: 1 }); // Default to manual
  });

  it("should calculate daily breakdown correctly", () => {
    const sessions: SessionSummary[] = [
      createSession("1", "COMPLETED", 0, 60), // Today
      createSession("2", "FAILED", 0, 60),    // Today
      createSession("3", "COMPLETED", 1, 60), // Yesterday
      createSession("4", "COMPLETED", 8, 60), // 8 days ago (should be ignored in daily breakdown logic if optimized? No, logic iterates all sessions)
    ];

    // Wait, the logic iterates all sessions and updates dailyData IF the date exists in dailyData.
    // dailyData is initialized with `days` (e.g. 7).

    const result = calculateSessionMetrics(sessions, 2, now); // Only 2 days: Today and Yesterday

    expect(result.dailyBreakdown).toHaveLength(2);

    // Today (2024-01-31)
    const today = result.dailyBreakdown.find(d => d.date === "2024-01-31");
    expect(today).toBeDefined();
    expect(today?.created).toBe(2);
    expect(today?.completed).toBe(1);
    expect(today?.failed).toBe(1);

    // Yesterday (2024-01-30)
    const yesterday = result.dailyBreakdown.find(d => d.date === "2024-01-30");
    expect(yesterday).toBeDefined();
    expect(yesterday?.created).toBe(1);
    expect(yesterday?.completed).toBe(1);
    expect(yesterday?.usageSpike).toBe(false);

    // Session from 8 days ago (2024-01-23) should not be in the breakdown if days=2
    const oldDay = result.dailyBreakdown.find(d => d.date === "2024-01-23");
    expect(oldDay).toBeUndefined();
  });

  it("should flag usage spikes when daily tokens exceed the threshold", () => {
    const sessions: SessionSummary[] = [
      createSession("1", "COMPLETED", 0, 60, "manual", 20000),
      createSession("2", "COMPLETED", 1, 60, "manual", 500),
    ];

    const result = calculateSessionMetrics(sessions, 7, now);

    expect(result.usage.spikeDays).toBe(1);
    const today = result.dailyBreakdown.find(d => d.date === "2024-01-31");
    expect(today?.usageSpike).toBe(true);
  });
});
