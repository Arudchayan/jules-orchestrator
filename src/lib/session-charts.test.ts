import { describe, it, expect } from 'vitest';
import { buildSessionChartData } from './session-charts';
import type { Session } from '@/modules/jules-bridge';

describe('buildSessionChartData', () => {
    const now = new Date('2024-05-20T12:00:00Z');
    const today = now.toISOString();
    const yesterday = new Date('2024-05-19T12:00:00Z').toISOString();
    const threeDaysAgo = new Date('2024-05-17T12:00:00Z').toISOString();
    const oldDate = new Date('2024-01-01T12:00:00Z').toISOString();

    const mockSessions: Session[] = [
        {
            name: 'sessions/1',
            prompt: 'Task 1',
            state: 'COMPLETED',
            url: '',
            createTime: today,
            updateTime: today,
        },
        {
            name: 'sessions/2',
            prompt: 'Task 2',
            state: 'FAILED',
            url: '',
            createTime: yesterday,
            updateTime: yesterday,
        },
        {
            name: 'sessions/3',
            prompt: 'Task 3',
            state: 'IN_PROGRESS',
            url: '',
            createTime: today,
            updateTime: today,
        },
        {
            name: 'sessions/4',
            prompt: 'Task 4',
            state: 'QUEUED',
            url: '',
            createTime: threeDaysAgo,
            updateTime: threeDaysAgo,
            outputs: [{ pullRequest: { url: 'http://pr', title: 'PR', description: 'desc' } }]
        },
        {
            name: 'sessions/5',
            prompt: 'Task 5',
            state: 'COMPLETED',
            url: '',
            createTime: oldDate, // Should not be in charts
            updateTime: oldDate,
        }
    ];

    it('should generate correct chart data and summary stats', () => {
        const result = buildSessionChartData(mockSessions, now);

        // Status distribution: last 7-day chart window only
        const completed = result.statusDistribution.find(s => s.status === 'COMPLETED');
        const failed = result.statusDistribution.find(s => s.status === 'FAILED');
        const inProgress = result.statusDistribution.find(s => s.status === 'IN_PROGRESS');

        expect(completed?.value).toBe(1); // Window excludes oldDate
        expect(failed?.value).toBe(1);
        expect(inProgress?.value).toBe(1);

        // Verify buckets (last 7 days only)
        const lastBucket = result.overTime[result.overTime.length - 1];
        expect(lastBucket.sessions).toBe(2);
        expect(lastBucket.completed).toBe(1);

        const yesterdayBucket = result.overTime[result.overTime.length - 2];
        expect(yesterdayBucket.sessions).toBe(1);
        expect(yesterdayBucket.failed).toBe(1);

        const threeDaysBucket = result.overTime[result.overTime.length - 4];
        expect(threeDaysBucket.sessions).toBe(1);

        let totalChartSessions = 0;
        for (const curr of result.overTime) {
            totalChartSessions += curr.sessions;
        }
        expect(totalChartSessions).toBe(4); // 5 total - 1 old

        // Summary stats: full loaded catalog (includes session outside chart window)
        expect(result.summary.activeCount).toBe(2); // IN_PROGRESS + QUEUED
        expect(result.summary.completedCount).toBe(2);
        expect(result.summary.failedCount).toBe(1);
        expect(result.summary.prsCreatedCount).toBe(1); // One session has PR
    });
});
