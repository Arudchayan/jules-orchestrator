import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { notificationService } from './notifications';
import prisma from '@/lib/db';
import * as slackHandler from './slack/handler';
import * as _discordHandler from './discord/handler';
import * as _security from '@/lib/security';

vi.mock('@/lib/db', () => ({
  default: {
    notificationChannel: {
      findMany: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
  },
}));

vi.mock('./slack/handler', () => ({
  createSlackClient: vi.fn(),
}));

vi.mock('./discord/handler', () => ({
  createDiscordClient: vi.fn(),
}));

vi.mock('@/lib/security', () => ({
  safeFetch: vi.fn(async () => ({ ok: true, json: async () => ({}) })),
}));

describe('Notification Service Benchmark with Failures', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(prisma.notificationChannel.findMany).mockResolvedValue([
      {
        id: '1',
        type: 'slack',
        config: JSON.stringify({ botToken: 'token', defaultChannel: 'general' }),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        name: 'Slack',
      }
    ] as unknown as never);

    let slackAttempts = 0;
    vi.mocked(slackHandler.createSlackClient).mockReturnValue({
      postMessage: async () => {
        slackAttempts++;
        if (slackAttempts < 3) {
          throw new Error('Slack API error');
        }
        return { ok: true, ts: '123', channel: 'general' };
      },
    } as unknown as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('measures execution time for sending notifications with failures', async () => {
    const notification = {
      type: 'info' as const,
      title: 'Test Notification',
      message: 'This is a test',
      channels: ['slack'],
    };

    await notificationService.refreshChannels();

    const start = performance.now();
    await notificationService.send(notification);
    const end = performance.now();

    const duration = end - start;
    console.log(`Execution time with failures: ${duration.toFixed(2)}ms`);

    expect(slackHandler.createSlackClient).toHaveBeenCalled();
  });
});
