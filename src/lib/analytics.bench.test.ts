import { describe, bench } from 'vitest';
import { calculateSessionMetrics, type SessionSummary } from './analytics';

const now = new Date();
const sessionsCount = 10000;
const sessions: SessionSummary[] = Array.from({ length: sessionsCount }).map((_, i) => {
    const createdAt = new Date(now);
    createdAt.setDate(createdAt.getDate() - (i % 30));
    const completedAt = i % 3 === 0 ? new Date(createdAt.getTime() + 60000) : null;
    return {
        id: `session-${i}`,
        state: i % 3 === 0 ? "COMPLETED" : i % 3 === 1 ? "FAILED" : "IN_PROGRESS",
        createdAt,
        completedAt,
        triggeredBy: i % 2 === 0 ? "github" : "manual",
        tokensUsed: i % 2 === 0 ? 100 : 0,
        estimatedCost: i % 2 === 0 ? 0.01 : 0,
        prUrl: i % 5 === 0 ? "https://github.com/pr" : null,
    };
});

describe('calculateSessionMetrics Benchmark', () => {
    bench('performance', () => {
        calculateSessionMetrics(sessions, 30, now);
    });
});
