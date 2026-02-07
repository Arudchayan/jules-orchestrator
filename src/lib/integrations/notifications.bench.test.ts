import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { notificationService } from './notifications';
import prisma from '@/lib/db';
import * as slackHandler from './slack/handler';
import * as discordHandler from './discord/handler';
import * as security from '@/lib/security';

// Mock dependencies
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
  validateUrlSafety: vi.fn(async () => true),
}));

describe('Notification Service Benchmark', () => {
  const DELAY_MS = 100;

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock Prisma channels
    vi.mocked(prisma.notificationChannel.findMany).mockResolvedValue([
      {
        id: '1',
        type: 'slack',
        config: JSON.stringify({ botToken: 'token', defaultChannel: 'general' }),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        name: 'Slack',
      },
      {
        id: '2',
        type: 'discord',
        config: JSON.stringify({ webhookUrl: 'https://discord.com/api/webhooks/123' }),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        name: 'Discord',
      },
      {
        id: '3',
        type: 'teams',
        config: JSON.stringify({ webhookUrl: 'https://outlook.office.com/webhook/123' }),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        name: 'Teams',
      },
      {
        id: '4',
        type: 'webhook',
        config: JSON.stringify({ url: 'https://example.com/webhook' }),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        name: 'Webhook',
      },
    ] as unknown as never);

    // Mock Slack Client
    vi.mocked(slackHandler.createSlackClient).mockReturnValue({
      postMessage: async () => {
        await new Promise(resolve => setTimeout(resolve, DELAY_MS));
        return { ok: true, ts: '123', channel: 'general' };
      },
    } as unknown as never);

    // Mock Discord Client
    vi.mocked(discordHandler.createDiscordClient).mockReturnValue({
      sendMessage: async () => {
        await new Promise(resolve => setTimeout(resolve, DELAY_MS));
        return true;
      },
    } as unknown as never);

    // Mock Fetch for Teams and Webhook
    global.fetch = vi.fn(async () => {
      await new Promise(resolve => setTimeout(resolve, DELAY_MS));
      return {
        ok: true,
        json: async () => ({}),
      } as Response;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('measures execution time for sending notifications', async () => {
    const notification = {
      type: 'info' as const,
      title: 'Test Notification',
      message: 'This is a test',
      channels: ['slack', 'discord', 'teams', 'webhook'],
    };

    // Force refresh channels to ensure we hit the DB mock
    await notificationService.refreshChannels();

    const start = performance.now();
    await notificationService.send(notification);
    const end = performance.now();

    const duration = end - start;
    console.log(`Execution time: ${duration.toFixed(2)}ms`);

    // Verify all channels were called
    expect(slackHandler.createSlackClient).toHaveBeenCalled();
    expect(discordHandler.createDiscordClient).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(2); // Teams and Webhook
    expect(vi.mocked(security.validateUrlSafety)).toHaveBeenCalled();
  });
});
