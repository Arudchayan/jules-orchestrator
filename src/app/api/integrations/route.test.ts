
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET, POST } from './route';
import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { auth } from '@/auth';

const envMock = {
  NODE_ENV: 'test' as const,
  INTEGRATION_CONFIG_ENCRYPTION_KEY: 'test-key',
  E2E_BYPASS_AUTH: undefined as string | undefined,
};
vi.mock('@/env', () => ({
  get env() {
    return envMock;
  },
}));

// Mock the auth module
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/auth-bypass', () => ({
  isE2EAuthBypassEnabled: () => envMock.E2E_BYPASS_AUTH === 'true',
}));

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    integration: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

describe('Integration API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('E2E_BYPASS_AUTH', 'false');
    envMock.E2E_BYPASS_AUTH = undefined;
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

    it('should return 401 when user not found in db', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'GET',
      });

      const response = await GET(req);
      expect(response.status).toBe(401);
    });

    it('should return empty list when E2E bypass and no session (no DB user impersonation)', async () => {
      vi.stubEnv('E2E_BYPASS_AUTH', 'true');
      envMock.E2E_BYPASS_AUTH = 'true';
      vi.mocked(auth).mockResolvedValue(null);

      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'GET',
      });

      const response = await GET(req);
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.integrations).toEqual([]);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.user.findFirst).not.toHaveBeenCalled();
      expect(prisma.integration.findMany).not.toHaveBeenCalled();
    });

    it('should return empty list when E2E bypass impersonates the local operator', async () => {
      vi.stubEnv('E2E_BYPASS_AUTH', 'true');
      envMock.E2E_BYPASS_AUTH = 'true';
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'e2e-bypass-user', email: 'e2e@jules.local', name: 'Local Operator', image: null },
      });

      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'GET',
      });

      const response = await GET(req);
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.integrations).toEqual([]);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.integration.findMany).not.toHaveBeenCalled();
    });

    it('should filter integrations by user ownership', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: 'user-1',
        teamMemberships: [{ teamId: 'team-1' }]
      } as unknown as never);

      // @ts-expect-error - Mocking partial return type
      vi.mocked(prisma.integration.findMany).mockResolvedValue([]);

      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'GET',
      });

      const response = await GET(req);

      expect(response.status).toBe(200);
      expect(prisma.integration.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: {
          OR: [
            { userId: 'user-1' },
            { AND: [{ userId: null }, { teamId: null }] },
            { teamId: { in: ['team-1'] } },
          ],
        },
        select: expect.objectContaining({
          id: true,
          config: true,
          _count: { select: { events: true } },
        }),
      }));
    });

    it('should isolate a corrupt enc:v1: row instead of returning 500', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: 'user-1',
        teamMemberships: [{ teamId: 'team-1' }]
      } as unknown as never);

      const now = new Date();
      // @ts-expect-error - Mocking partial return type
      vi.mocked(prisma.integration.findMany).mockResolvedValue([
        {
          id: 'good-1', type: 'slack', name: 'Good',
          config: JSON.stringify({ secretScopes: ['chat'] }),
          isActive: true, lastSyncAt: null, createdAt: now, updatedAt: now,
          userId: 'user-1', teamId: null, _count: { events: 0 },
        },
        {
          id: 'bad-1', type: 'slack', name: 'Bad',
          config: 'enc:v1:corrupt-payload!!!',
          isActive: true, lastSyncAt: null, createdAt: now, updatedAt: now,
          userId: 'user-1', teamId: null, _count: { events: 0 },
        },
      ]);

      const req = new NextRequest(new URL('http://localhost/api/integrations'), {
        method: 'GET',
      });

      const response = await GET(req);
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.integrations).toHaveLength(2);
      const bad = body.integrations.find((i: { id: string }) => i.id === 'bad-1');
      const good = body.integrations.find((i: { id: string }) => i.id === 'good-1');
      expect(bad.decryptError).toBe(true);
      expect(bad.config).toEqual({});
      expect(good.decryptError).toBeUndefined();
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

    it('should sanitize secrets in the response and assign ownership', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'user-1' } as unknown as never);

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
        config: JSON.stringify(config),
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

      // Check sanitization
      expect(data.integration.config.apiKey).toBe('••••••••');
      expect(data.integration.config.name).toBe('public');

      // Check ownership assignment
      expect(prisma.integration.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          user: { connect: { email: 'test@example.com' } },
        }),
      }));
    });
  });
});
