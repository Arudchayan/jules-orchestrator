
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, POST } from './route';
import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { encryptConfig } from '@/lib/encryption';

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

    it('should sanitize secrets in the response', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);

      const config = { apiKey: 'secret-123', name: 'public' };
      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'POST',
        body: JSON.stringify({
          type: 'slack',
          name: 'Slack Integration',
          config,
        }),
      });

      // Mock prisma response
      // @ts-expect-error - Mocking partial return type
      vi.mocked(prisma.integration.create).mockResolvedValue({
        id: '1',
        type: 'slack',
        name: 'Slack Integration',
        config: JSON.stringify(encryptConfig(config)),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        userId: 'user-1',
        teamId: null,
        lastSyncAt: null,
      });

      const response = await POST(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.integration).toBeDefined();
      expect(data.integration.config).toBeDefined();

      // This expectation should fail until the fix is implemented
      expect(data.integration.config.apiKey).toBe('••••••••');
      expect(data.integration.config.name).toBe('public');
    });
  });
});
