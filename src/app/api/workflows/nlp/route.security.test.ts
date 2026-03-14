
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from './route';
import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { auth } from '@/auth';

// Mock auth
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    workflow: {
      create: vi.fn(),
    },
    workflowStep: {
      create: vi.fn(),
      createMany: vi.fn(),
    },
  },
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
  RATE_LIMITS: { search: {} },
  rateLimitHeaders: vi.fn().mockReturnValue({}),
}));

describe('NLP Workflow API Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POST /api/workflows/nlp should assign userId when creating a workflow', async () => {
    // Setup
    const mockUser = { id: 'user-123', email: 'test@example.com' };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(auth).mockResolvedValue({ user: { email: mockUser.email } } as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(prisma.workflow.create).mockResolvedValue({ id: 'workflow-1' } as any);

    const req = new NextRequest('http://localhost:3000/api/workflows/nlp', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Workflow',
        description: 'Create a session when I say so',
        save: true
      }),
    });

    // Execute
    await POST(req);

    // Assert
    expect(prisma.workflow.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        userId: mockUser.id
      })
    }));
  });
});
