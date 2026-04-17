import { describe, it, vi, expect, beforeEach } from 'vitest';
import { sendAlert } from './service';
import prisma from '@/lib/db';
import * as transport from './transport';

// Mock the prisma client
vi.mock('@/lib/db', () => ({
  default: {
    notificationChannel: {
      findMany: vi.fn(),
    },
  },
}));

// Mock the transport
vi.mock('./transport', async (importOriginal) => {
  const actual = await importOriginal<typeof transport>();
  return {
    ...actual,
    sendEmail: vi.fn(),
  };
});

describe('sendAlert Performance Benchmark', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('measures execution time for sending alerts to multiple channels', async () => {
    const channelCount = 50;
    const latency = 50; // 50ms simulated latency per email

    const now = new Date();
    // Mock channels
    const channels = Array.from({ length: channelCount }, (_, i) => ({
      id: `channel-${i}`,
      type: 'email',
      name: `Channel ${i}`,
      config: JSON.stringify({ alertsEnabled: true, toEmails: ['test@example.com'] }),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    }));

    vi.mocked(prisma.notificationChannel.findMany).mockResolvedValue(channels);

    // Mock sendEmail with delay
    vi.mocked(transport.sendEmail).mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, latency));
      return true;
    });

    const start = performance.now();
    await sendAlert('session_failed', { title: 'Test Alert', message: 'Something went wrong' });
    const end = performance.now();
    const duration = end - start;

    console.log(`Benchmark: sendAlert with ${channelCount} channels took ${duration.toFixed(2)}ms (Latency: ${latency}ms)`);

    // Verify calls
    expect(prisma.notificationChannel.findMany).toHaveBeenCalled();
    expect(transport.sendEmail).toHaveBeenCalledTimes(channelCount);

    // Baseline expectation: sequential execution should take at least channelCount * latency
    // Optimized expectation: should take slightly more than latency (parallel)

    // We don't assert duration here to avoid flaky tests, but we log it.
  });
});
