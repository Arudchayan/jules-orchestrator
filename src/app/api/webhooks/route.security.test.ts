import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, POST } from './route';
import { GET as GET_ID, PATCH, DELETE } from './[id]/route';
import { NextRequest } from 'next/server';

// Mock auth
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    user: {
      findUnique: vi.fn().mockResolvedValue({ id: 'user-1' }),
    },
    webhook: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: '1', secret: 'secret' }),
      findUnique: vi.fn().mockResolvedValue({ id: '1', secret: 'secret' }),
      findFirst: vi.fn().mockResolvedValue({ id: '1', secret: 'secret' }),
      update: vi.fn().mockResolvedValue({ id: '1', secret: 'secret' }),
      delete: vi.fn().mockResolvedValue({ id: '1' }),
    },
  },
}));

// Mock utils
vi.mock('@/lib/integrations/utils', () => ({
  generateWebhookSecret: vi.fn().mockReturnValue('mock-secret'),
}));

// Mock rate limit
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true, remaining: 10, resetTime: Date.now() + 60000 }),
  getClientIp: vi.fn().mockReturnValue('127.0.0.1'),
  combineRateLimits: vi.fn().mockImplementation((r1, r2) => {
    if (!r1.success) return r1;
    if (r2 && !r2.success) return r2;
    return r1;
  }),
  RATE_LIMITS: { api: {}, write: {} },
  rateLimitHeaders: vi.fn().mockReturnValue({}),
}));

import { auth } from '@/auth';
import { checkRateLimit } from '@/lib/rate-limit';

describe('Webhooks API Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default to unauthenticated
    vi.mocked(auth).mockResolvedValue(null as never);
  });

  it('GET /api/webhooks should return 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks', {
      method: 'GET',
    });
    const response = await GET(req);

    expect(response.status).toBe(401);
  });

  it('POST /api/webhooks should return 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks', {
      method: 'POST',
      body: JSON.stringify({ name: 'Test Webhook' }),
    });
    const response = await POST(req);

    expect(response.status).toBe(401);
  });

  it('GET /api/webhooks/[id] should return 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks/1');
    const response = await GET_ID(req, { params: Promise.resolve({ id: '1' }) });

    expect(response.status).toBe(401);
  });

  it('PATCH /api/webhooks/[id] should return 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks/1', {
      method: 'PATCH',
      body: JSON.stringify({ name: 'Updated' }),
    });
    const response = await PATCH(req, { params: Promise.resolve({ id: '1' }) });

    expect(response.status).toBe(401);
  });

  it('DELETE /api/webhooks/[id] should return 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks/1', {
      method: 'DELETE',
    });
    const response = await DELETE(req, { params: Promise.resolve({ id: '1' }) });

    expect(response.status).toBe(401);
  });

  it('GET /api/webhooks should apply user rate limiting when authenticated', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as any);

    const req = new NextRequest('http://localhost:3000/api/webhooks', {
      method: 'GET',
    });
    await GET(req);

    expect(checkRateLimit).toHaveBeenCalledWith(
      expect.stringContaining('webhooks:get:user:test@example.com'),
      expect.anything()
    );
  });
});
