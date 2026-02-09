import { describe, it } from 'vitest';
import { calculateSessionMetrics, SessionSummary } from './analytics';

const now = new Date();
const sessions: SessionSummary[] = Array.from({ length: 10000 }).map((_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (i % 30));
    return {
        id: `session-${i}`,
        state: "COMPLETED",
        createdAt: d,
        completedAt: new Date(d.getTime() + 1000),
        triggeredBy: "manual",
        tokensUsed: 100,
        estimatedCost: 0.01,
        prUrl: null,
    };
});

describe('calculateSessionMetrics', () => {
    it('performance', () => {
        const start = performance.now();
        calculateSessionMetrics(sessions, 30, now);
        const end = performance.now();
        console.log(`calculateSessionMetrics: ${(end - start).toFixed(2)}ms`);
    });
});
