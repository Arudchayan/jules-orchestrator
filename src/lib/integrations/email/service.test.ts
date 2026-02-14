import { describe, it, expect, vi, beforeEach } from 'vitest';
import { collectDailyDigestData } from './service';

// Hoist the mock object creation
const { mockPrisma } = vi.hoisted(() => {
  return {
    mockPrisma: {
      session: {
        groupBy: vi.fn(),
        count: vi.fn(),
      },
      workflowRun: {
        groupBy: vi.fn(),
      },
      integrationEvent: {
        count: vi.fn(),
        aggregate: vi.fn(),
      },
      notificationChannel: {
        findMany: vi.fn(),
      },
    },
  };
});

vi.mock('@/lib/db', () => ({
  default: mockPrisma,
  prisma: mockPrisma,
}));

describe('collectDailyDigestData', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should optimize DB queries by using aggregate for integration events', async () => {
    // Mock return values for sessions/workflows to avoid undefined errors
    mockPrisma.session.groupBy.mockResolvedValue([]);
    mockPrisma.session.count.mockResolvedValue(5); // prsCreated
    mockPrisma.workflowRun.groupBy.mockResolvedValue([]);

    // Mock integration event aggregation (for the optimized version)
    mockPrisma.integrationEvent.aggregate.mockResolvedValue({
      _count: {
        _all: 20,       // total events
        sessionId: 8    // auto-fixes (events with sessionId)
      }
    });

    // Mock count for the current/unoptimized version
    // We mock specific return values to distinguish calls if needed,
    // but here we just want it to work regardless of implementation state for initial run.
    mockPrisma.integrationEvent.count.mockImplementation((args) => {
        // First call (total events)
        if (!args.where.sessionId) return Promise.resolve(20);
        // Second call (with sessionId)
        return Promise.resolve(8);
    });

    const data = await collectDailyDigestData();

    // Verify results match regardless of implementation
    expect(data.integrations.events).toBe(20);
    expect(data.integrations.autoFixes).toBe(8);
    expect(data.sessions.prsCreated).toBe(5);

    // This assertion will FAIL until I implement the optimization
    expect(mockPrisma.integrationEvent.aggregate).toHaveBeenCalledTimes(1);
    expect(mockPrisma.integrationEvent.count).not.toHaveBeenCalled();
  });
});
