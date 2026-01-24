
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, POST } from './route';
import { NextRequest } from 'next/server';

// Mock the auth module
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

import { auth } from '@/auth';

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    integration: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
  },
}));

describe('Integration API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/integrations', () => {
    it('should return 401 when not authenticated', async () => {
      // Setup: auth returns null (unauthenticated)
      vi.mocked(auth).mockResolvedValue(null);

      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'GET',
      });

      const response = await GET(req);
      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/integrations', () => {
    it('should return 401 when not authenticated', async () => {
      vi.mocked(auth).mockResolvedValue(null);

      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'POST',
        body: JSON.stringify({ type: 'slack', name: 'test', config: {} }),
      });

      const response = await POST(req);

      expect(response.status).toBe(401);
    });
  });
});
