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
    webhook: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: '1', secret: 'secret' }),
      findUnique: vi.fn().mockResolvedValue({ id: '1', secret: 'secret' }),
      update: vi.fn().mockResolvedValue({ id: '1', secret: 'secret' }),
      delete: vi.fn().mockResolvedValue({ id: '1' }),
    },
  },
}));

// Mock utils
vi.mock('@/lib/integrations/utils', () => ({
  generateWebhookSecret: vi.fn().mockReturnValue('mock-secret'),
}));

import { auth } from '@/auth';

describe('Webhooks API Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default to unauthenticated
    vi.mocked(auth).mockResolvedValue(null as never);
  });

  it('GET /api/webhooks should return 401 when unauthenticated', async () => {
    // req is not used in GET, so we can omit it or pass undefined if possible,
    // but the handler doesn't take args.
    const response = await GET();

    // In the vulnerable state, this will fail (it returns 200 or 500 depending on prisma mock, likely 200)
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
});
