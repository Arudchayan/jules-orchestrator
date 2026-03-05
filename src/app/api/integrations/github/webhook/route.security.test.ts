import { describe, it, expect, vi, beforeEach } from 'vitest';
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
  },
}));

// Mock github handler
vi.mock('@/lib/integrations/github/handler', () => ({
  githubActionsHandler: {
    verifySignature: vi.fn().mockReturnValue(true), // Assume signature is valid if checked
    parseWebhook: vi.fn().mockResolvedValue({ type: 'ci.completed', payload: {} }), // Valid event
  },
}));

import prisma from '@/lib/db';

describe('GitHub Webhook Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should verify signature when secret is configured', async () => {
    // Setup: Integration with webhookSecret
    vi.mocked(prisma.integration.findMany).mockResolvedValue([{ 
      id: 'int-1',
      type: 'github_actions',
      isActive: true,
      config: JSON.stringify({ webhookSecret: 'super-secret' }),
      createdAt: new Date(),
      updatedAt: new Date(),
      name: 'GitHub',
    } as unknown as never]);

    // Request WITHOUT signature header
    const req = new NextRequest('http://localhost:3000/api/integrations/github/webhook', {
      method: 'POST',
      body: JSON.stringify({ action: 'completed' }),
      // headers: {} // No signature header
    });

    const response = await POST(req);

    // Expect 401 because secret is configured but signature is missing
    expect(response.status).toBe(401);

    // Check error message if possible
    const body = await response.json().catch(() => ({}));
    if (response.status !== 401) {
        console.log('Response status was:', response.status);
        console.log('Response body:', body);
    }
  });

  it('should reject webhook when secret is NOT configured', async () => {
    // Setup: Integration WITHOUT webhookSecret
    vi.mocked(prisma.integration.findMany).mockResolvedValue([{ 
      id: 'int-1',
      type: 'github_actions',
      isActive: true,
      config: JSON.stringify({ }), // Empty config
      createdAt: new Date(),
      updatedAt: new Date(),
      name: 'GitHub',
    } as unknown as never]);

    const req = new NextRequest('http://localhost:3000/api/integrations/github/webhook', {
      method: 'POST',
      body: JSON.stringify({ action: 'completed' }),
    });

    const response = await POST(req);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe('Webhook secret not configured');
  });
});
