import { describe, it } from 'vitest';
import { buildSessionChartData } from './session-charts';
import type { Session } from '@/lib/jules-api';

const now = new Date();
const sessionsCount = 50000;
const sessions: Session[] = Array.from({ length: sessionsCount }).map((_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (i % 30));
    return {
        name: `sessions/${i}`,
        prompt: `Task ${i}`,
        state: i % 3 === 0 ? "COMPLETED" : i % 3 === 1 ? "FAILED" : "IN_PROGRESS",
        url: '',
        createTime: d.toISOString(),
        updateTime: new Date(d.getTime() + 1000).toISOString(),
    };
});

describe('buildSessionChartData Benchmark', () => {
    it('performance', () => {
        const start = performance.now();
        buildSessionChartData(sessions, now);
        const end = performance.now();
        console.log(`buildSessionChartData (${sessionsCount} items): ${(end - start).toFixed(4)}ms`);
    });
});
