/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET } from './route';
import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { auth } from '@/auth';

// Mock dependencies
vi.mock('@/lib/db', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    activityLog: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}));

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(() => ({ success: true })),
  getClientIp: vi.fn(() => '127.0.0.1'),
  RATE_LIMITS: { api: 100 },
  rateLimitHeaders: vi.fn(() => ({})),
}));

describe('GET /api/activity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('secure: filters activities by authenticated user', async () => {
    // 1. Setup authenticated user
    const mockSession = { user: { email: 'user@example.com' } };
    vi.mocked(auth).mockResolvedValue(mockSession as any);

    // Mock DB user lookup
    const mockDbUser = { id: 'user-123', email: 'user@example.com' };
    vi.mocked(prisma.user.findUnique).mockResolvedValue(mockDbUser as any);

    // Mock Activity Log response
    vi.mocked(prisma.activityLog.findMany).mockResolvedValue([]);
    vi.mocked(prisma.activityLog.count).mockResolvedValue(0);

    // 2. Setup mock request
    const req = new NextRequest('http://localhost:3000/api/activity');

    // 3. Call endpoint
    await GET(req);

    // 4. Assert security - verify findMany was called WITH userId filter
    const findManyCall = vi.mocked(prisma.activityLog.findMany).mock.calls[0][0];

    expect(findManyCall?.where).toHaveProperty('userId', 'user-123');
  });
});
