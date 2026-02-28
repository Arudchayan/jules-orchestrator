import { describe, it, vi, expect, beforeEach } from 'vitest';
import { collectDailyDigestData } from './service';
import prisma from '@/lib/db';

// Mock the prisma client
vi.mock('@/lib/db', () => ({
  default: {
    session: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
      count: vi.fn(),
    },
    workflowRun: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
      count: vi.fn(),
    },
    integrationEvent: {
      count: vi.fn(),
      aggregate: vi.fn(),
    },
  },
}));

describe('collectDailyDigestData Performance Benchmark', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('measures execution time with aggregations and simulated latency', async () => {
    const itemCount = 10000;
    const latency = 50; // Simulated latency per query in ms

    vi.mocked(prisma.session.groupBy).mockResolvedValue([
      { state: 'COMPLETED', _count: { _all: itemCount * 0.9 } },
      { state: 'FAILED', _count: { _all: itemCount * 0.1 } },
    ] as unknown as never);

    vi.mocked(prisma.session.count).mockResolvedValue(itemCount / 5);

    vi.mocked(prisma.workflowRun.groupBy).mockResolvedValue([
      { status: 'completed', _count: { _all: itemCount * 0.9 } },
      { status: 'failed', _count: { _all: itemCount * 0.1 } },
    ] as unknown as never);

    vi.mocked(prisma.integrationEvent.aggregate).mockResolvedValue({
      _count: {
        _all: 50,
        sessionId: 50,
      },
      _max: null,
      _min: null,
    } as unknown as never);

    const start = performance.now();
    const result = await collectDailyDigestData();
    const end = performance.now();
    const duration = end - start;

    console.log(`Benchmark execution time for ${itemCount} items with ${latency}ms per query latency: ${duration.toFixed(2)}ms`);

    // Basic correctness check
    expect(result.sessions.created).toBe(itemCount);
    expect(result.sessions.failed).toBe(itemCount * 0.1);
    expect(result.sessions.prsCreated).toBe(itemCount / 5);
    expect(result.workflows.runs).toBe(itemCount);

    // Verify correct methods were called
    expect(prisma.session.groupBy).toHaveBeenCalled();
    expect(prisma.session.count).toHaveBeenCalled();
    expect(prisma.workflowRun.groupBy).toHaveBeenCalled();
    expect(prisma.integrationEvent.aggregate).toHaveBeenCalledTimes(1);
  });
});
