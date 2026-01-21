import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, POST } from './route';
import { NextRequest } from 'next/server';

// Mock auth
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

// Mock prisma and service
vi.mock('@/lib/db', () => ({
  default: {
    codebaseHealth: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
    }
  },
}));

vi.mock('@/lib/codebase-health', () => ({
  codebaseHealthService: {
    getHistory: vi.fn().mockResolvedValue([]),
    checkDegradation: vi.fn().mockResolvedValue(null),
    record: vi.fn().mockResolvedValue({ overall: 100 }),
  },
}));

import { auth } from '@/auth';

describe('Health API Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default to unauthenticated
    vi.mocked(auth).mockResolvedValue(null as never);
  });

  it('GET /api/health should return 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/health');
    const response = await GET(req);
    expect(response.status).toBe(401);
  });

  it('POST /api/health should return 401 when unauthenticated', async () => {
    const req = new NextRequest('http://localhost:3000/api/health', {
      method: 'POST',
      body: JSON.stringify({
        repoOwner: 'test',
        repoName: 'test',
        metrics: {}
      }),
    });
    const response = await POST(req);
    expect(response.status).toBe(401);
  });
});
