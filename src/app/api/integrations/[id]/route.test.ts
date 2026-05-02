
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, PATCH } from './route';
import { NextRequest } from 'next/server';
import prisma from '@/lib/db';

vi.mock('@/env', () => ({
  env: {
    NODE_ENV: 'test',
    INTEGRATION_CONFIG_ENCRYPTION_KEY: 'test-key',
  }
}));

// Mock the auth module
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

import { auth } from '@/auth';

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    integration: {
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      updateMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  },
}));

describe('Integration ID API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockConfig = { apiKey: 'secret-123', name: 'public' };
  const mockIntegration = {
    id: '1',
    type: 'slack',
    name: 'Slack Integration',
    config: JSON.stringify(mockConfig),
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    userId: 'user-1',
    teamId: null,
    lastSyncAt: null,
    events: [],
  };

  describe('GET /api/integrations/[id]', () => {
    it('should return 401 when not authenticated', async () => {
      vi.mocked(auth).mockResolvedValue(null);
      const req = new NextRequest(new URL('http://localhost/api/integrations/1'), {
        method: 'GET',
      });
      const response = await GET(req, { params: Promise.resolve({ id: '1' }) });
      expect(response.status).toBe(401);
    });

    it('should sanitize secrets in the response', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1', email: 'test@example.com' } } as unknown as never);
      // Mock user lookup
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'user-1', email: 'test@example.com', teamMemberships: [] } as unknown as never);

      // @ts-expect-error - Mocking partial return type
      vi.mocked(prisma.integration.findUnique).mockResolvedValue(mockIntegration);

      const req = new NextRequest(new URL('http://localhost/api/integrations/1'), {
        method: 'GET',
      });

      const response = await GET(req, { params: Promise.resolve({ id: '1' }) });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.integration).toBeDefined();
      expect(data.integration.config).toBeDefined();

      // Check masking
      expect(data.integration.config.apiKey).toBe('••••••••');
      expect(data.integration.config.name).toBe('public');
    });

    it('should return 404 if integration not found', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1', email: 'test@example.com' } } as unknown as never);
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'user-1', email: 'test@example.com', teamMemberships: [] } as unknown as never);
      vi.mocked(prisma.integration.findUnique).mockResolvedValue(null);

      const req = new NextRequest(new URL('http://localhost/api/integrations/999'), {
        method: 'GET',
      });

      const response = await GET(req, { params: Promise.resolve({ id: '999' }) });

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/integrations/[id]', () => {
    it('should return 401 when not authenticated', async () => {
      vi.mocked(auth).mockResolvedValue(null);
      const req = new NextRequest(new URL('http://localhost/api/integrations/1'), {
        method: 'PATCH',
        body: JSON.stringify({}),
      });
      const response = await PATCH(req, { params: Promise.resolve({ id: '1' }) });
      expect(response.status).toBe(401);
    });

    it('should sanitize secrets in the response', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1', email: 'test@example.com' } } as unknown as never);
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'user-1', email: 'test@example.com', teamMemberships: [] } as unknown as never);
      const updateBody = { config: { apiKey: 'new-secret-456', name: 'updated-public' } };

      const req = new NextRequest(new URL('http://localhost/api/integrations/1'), {
        method: 'PATCH',
        body: JSON.stringify(updateBody),
      });

      // @ts-expect-error - Mocking partial return type
      vi.mocked(prisma.integration.findUnique).mockResolvedValue(mockIntegration);

      // @ts-expect-error - Mocking partial return type
      vi.mocked(prisma.integration.updateMany).mockResolvedValue({ count: 1 });

      // @ts-expect-error - Mocking partial return type
      vi.mocked(prisma.integration.findUnique).mockResolvedValue({
        ...mockIntegration,
        config: JSON.stringify(updateBody.config),
      });

      const response = await PATCH(req, { params: Promise.resolve({ id: '1' }) });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.integration).toBeDefined();
      expect(data.integration.config).toBeDefined();

      // Check masking
      expect(data.integration.config.apiKey).toBe('••••••••');
      expect(data.integration.config.name).toBe('updated-public');
    });
  });
});
