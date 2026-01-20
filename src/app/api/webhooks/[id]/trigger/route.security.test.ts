import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from './route';
import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { verifyHmacSignature } from '@/lib/integrations/utils';

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    webhook: {
      findUnique: vi.fn(),
    },
    webhookInvocation: {
      create: vi.fn(),
    },
    workflowRun: {
      create: vi.fn(),
    },
    session: {
      create: vi.fn(),
    }
  },
}));

// Mock utils
vi.mock('@/lib/integrations/utils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/integrations/utils')>();
  return {
    ...actual,
    verifyHmacSignature: vi.fn(),
  };
});

describe('Webhook Trigger Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should reject requests WITHOUT a signature', async () => {
    // Setup mock webhook
    vi.mocked(prisma.webhook.findUnique).mockResolvedValue({
      id: 'webhook-123',
      isActive: true,
      secret: 'super-secret-key',
      workflowId: 'workflow-123',
      workflow: { id: 'workflow-123', name: 'Test Workflow' },
    } as unknown as never);

    // Create request without signature headers
    const req = new NextRequest('http://localhost:3000/api/webhooks/webhook-123/trigger', {
      method: 'POST',
      body: JSON.stringify({ event: 'push' }),
    });

    const response = await POST(req, { params: Promise.resolve({ id: 'webhook-123' }) });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe('Missing signature');
  });

  it('should reject requests with INVALID signature', async () => {
    // Setup mock webhook
    vi.mocked(prisma.webhook.findUnique).mockResolvedValue({
      id: 'webhook-123',
      isActive: true,
      secret: 'super-secret-key',
      workflowId: 'workflow-123',
      workflow: { id: 'workflow-123', name: 'Test Workflow' },
    } as unknown as never);

    // Mock signature verification failure
    vi.mocked(verifyHmacSignature).mockReturnValue(false);

    const req = new NextRequest('http://localhost:3000/api/webhooks/webhook-123/trigger', {
      method: 'POST',
      headers: {
        'x-webhook-signature': 'invalid-signature'
      },
      body: JSON.stringify({ event: 'push' }),
    });

    const response = await POST(req, { params: Promise.resolve({ id: 'webhook-123' }) });

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe('Invalid signature');
  });

  it('should allow requests with VALID signature', async () => {
    // Setup mock webhook
    vi.mocked(prisma.webhook.findUnique).mockResolvedValue({
      id: 'webhook-123',
      isActive: true,
      secret: 'super-secret-key',
      workflowId: 'workflow-123',
      workflow: { id: 'workflow-123', name: 'Test Workflow' },
    } as unknown as never);

    vi.mocked(prisma.workflowRun.create).mockResolvedValue({ id: 'run-1' } as unknown as never);

    // Mock signature verification success
    vi.mocked(verifyHmacSignature).mockReturnValue(true);

    const req = new NextRequest('http://localhost:3000/api/webhooks/webhook-123/trigger', {
      method: 'POST',
      headers: {
        'x-webhook-signature': 'valid-signature'
      },
      body: JSON.stringify({ event: 'push' }),
    });

    const response = await POST(req, { params: Promise.resolve({ id: 'webhook-123' }) });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
  });
});
