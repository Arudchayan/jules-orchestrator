
import { describe, it, expect, vi, beforeEach } from 'vitest';
// We need to import the POST function from the route file.
// Since Next.js App Router routes export POST, we can import it.
import { POST } from './route';
import { NextRequest } from 'next/server';

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    integration: {
      findMany: vi.fn(),
    },
    integrationEvent: {
      create: vi.fn().mockResolvedValue({ id: 'event-1' }),
      update: vi.fn(),
    },
    deploymentWatch: {
      findFirst: vi.fn(),
    },
  },
}));

// Mock vercel handler
vi.mock('@/lib/integrations/vercel/handler', () => ({
  vercelHandler: {
    verifySignature: vi.fn(), // We'll mock return value in tests
    parseWebhook: vi.fn().mockResolvedValue({ type: 'deployment.created', payload: {} }),
  },
}));

import prisma from '@/lib/db';

describe('Vercel Webhook Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('SHOULD fail if signature is missing when secret IS configured', async () => {
    // Setup: Integration with webhookSecret
    vi.mocked(prisma.integration.findMany).mockResolvedValue([{ 
      id: 'int-vercel-1',
      type: 'vercel',
      isActive: true,
      config: JSON.stringify({ webhookSecret: 'my-secret-value' }),
      createdAt: new Date(),
      updatedAt: new Date(),
      name: 'Vercel Integration',
    } as unknown as never]);

    // Request WITHOUT signature header
    // The vulnerability is that this request currently SUCCEEDS (200 OK) instead of failing (401 Unauthorized)
    const req = new NextRequest('http://localhost:3000/api/integrations/vercel/webhook', {
      method: 'POST',
      body: JSON.stringify({ type: 'deployment.created', payload: {} }),
      // headers: {} // No x-vercel-signature header
    });

    const response = await POST(req);

    // We expect this to fail with 401 if secure.
    // If vulnerable, it will likely return 200 or processed.
    const body = await response.json();

    // In a secure implementation, this should be 401.
    // In the current vulnerable implementation, this test will fail if we assert 401.
    expect(response.status).toBe(401);
    expect(body.error).toMatch(/signature/i);
  });
});
