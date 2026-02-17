import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, POST } from './route';
import { GET as GET_ID, PATCH, DELETE } from './[id]/route';
import { NextRequest } from 'next/server';

// Mock auth
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

// Mock prisma
const mockPrisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  webhook: {
    findMany: vi.fn(),
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

vi.mock('@/lib/db', () => ({
  default: mockPrisma,
}));

// Mock utils
vi.mock('@/lib/integrations/utils', () => ({
  generateWebhookSecret: vi.fn().mockReturnValue('mock-secret'),
}));

// Mock rate limit
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true, remaining: 10, resetTime: Date.now() + 60000 }),
  combineRateLimits: vi.fn().mockReturnValue({ success: true, remaining: 10, resetTime: Date.now() + 60000 }),
  getClientIp: vi.fn().mockReturnValue('127.0.0.1'),
  RATE_LIMITS: { api: {}, write: {} },
  rateLimitHeaders: vi.fn().mockReturnValue({}),
}));

// Mock validations
vi.mock('@/lib/validations', () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  createWebhookSchema: { parse: (x: any) => x },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  validateBody: (_schema: any, data: any) => ({ success: true, data }),
}));

import { auth } from '@/auth';

describe('Webhooks API BOLA Protection', () => {
  const userA = { id: 'user-a', email: 'userA@example.com' };
  const userB = { id: 'user-b', email: 'userB@example.com' };

  const webhookA = { id: 'webhook-a', userId: userA.id, name: 'Webhook A', secret: 'secret-a' };
  const webhookB = { id: 'webhook-b', userId: userB.id, name: 'Webhook B', secret: 'secret-b' };

  beforeEach(() => {
    vi.clearAllMocks();
    // Default to User A authenticated
    // @ts-expect-error - mockResolvedValue is correct for the mocked function but TS gets confused with auth types
    vi.mocked(auth).mockResolvedValue({ user: { email: userA.email } });

    // Mock user lookup
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockPrisma.user.findUnique.mockImplementation(({ where }: any) => {
      if (where.email === userA.email) return Promise.resolve(userA);
      if (where.email === userB.email) return Promise.resolve(userB);
      return Promise.resolve(null);
    });
  });

  describe('GET /api/webhooks', () => {
    it('should only return webhooks belonging to the authenticated user', async () => {
      // Mock findMany to return all webhooks if no filter provided (simulating current vulnerable behavior)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      mockPrisma.webhook.findMany.mockImplementation(({ where }: any) => {
        if (!where || !where.userId) {
            // Vulnerable behavior: return all
            return Promise.resolve([webhookA, webhookB]);
        }
        if (where.userId === userA.id) return Promise.resolve([webhookA]);
        return Promise.resolve([]);
      });

      const req = new NextRequest('http://localhost:3000/api/webhooks');
      const response = await GET(req);
      const data = await response.json();

      // Expectation: Only User A's webhook should be returned
      expect(response.status).toBe(200);
      expect(data.webhooks).toHaveLength(1);
      expect(data.webhooks[0].id).toBe(webhookA.id);

      // Verify prisma was called with userId filter
      expect(mockPrisma.webhook.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: userA.id }),
        })
      );
    });
  });

  describe('POST /api/webhooks', () => {
    it('should create webhook associated with the authenticated user', async () => {
      mockPrisma.webhook.create.mockResolvedValue(webhookA);

      const req = new NextRequest('http://localhost:3000/api/webhooks', {
        method: 'POST',
        body: JSON.stringify({ name: 'New Webhook' }),
      });
      await POST(req);

      expect(mockPrisma.webhook.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: userA.id,
          }),
        })
      );
    });
  });

  describe('GET /api/webhooks/[id]', () => {
    it('should return 404 when trying to access another user\'s webhook', async () => {
      // Mock finding webhook B (owned by user B)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      mockPrisma.webhook.findUnique.mockImplementation(({ where }: any) => {
        if (where.id === webhookB.id) return Promise.resolve(webhookB);
        return Promise.resolve(null);
      });
      // Mock findFirst for secure implementation
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      mockPrisma.webhook.findFirst.mockImplementation(({ where }: any) => {
        if (where.id === webhookB.id && where.userId === userA.id) return Promise.resolve(null);
        return Promise.resolve(null);
      });

      const req = new NextRequest(`http://localhost:3000/api/webhooks/${webhookB.id}`);
      const response = await GET_ID(req, { params: Promise.resolve({ id: webhookB.id }) });

      expect(response.status).toBe(404); // Should be not found for User A
    });
  });

  describe('PATCH /api/webhooks/[id]', () => {
    it('should return 404/403 when trying to update another user\'s webhook', async () => {
       // Mock finding webhook B (owned by user B)
       mockPrisma.webhook.findUnique.mockResolvedValue(webhookB);
       mockPrisma.webhook.findFirst.mockResolvedValue(null); // User A doesn't own Webhook B

      const req = new NextRequest(`http://localhost:3000/api/webhooks/${webhookB.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Hacked' }),
      });
      const response = await PATCH(req, { params: Promise.resolve({ id: webhookB.id }) });

      expect(response.status).toBe(404); // Or 403, but 404 is safer (hide existence)
    });
  });

  describe('DELETE /api/webhooks/[id]', () => {
    it('should return 404/403 when trying to delete another user\'s webhook', async () => {
        // Mock finding webhook B (owned by user B)
       mockPrisma.webhook.findUnique.mockResolvedValue(webhookB);
       mockPrisma.webhook.findFirst.mockResolvedValue(null);

      const req = new NextRequest(`http://localhost:3000/api/webhooks/${webhookB.id}`, {
        method: 'DELETE',
      });
      const response = await DELETE(req, { params: Promise.resolve({ id: webhookB.id }) });

      expect(response.status).toBe(404);
    });
  });
});
