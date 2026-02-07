import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST, GET } from './route';
import { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { resetRateLimit } from '@/lib/rate-limit';

// Mock auth
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    workflow: {
      create: vi.fn(),
    },
    workflowStep: {
      create: vi.fn(),
    },
  },
}));

describe('NLP Workflow API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimit();
  });

  describe('POST /api/workflows/nlp', () => {
    it('should return 401 if not authenticated', async () => {
      vi.mocked(auth).mockResolvedValue(null);

      const req = new NextRequest('http://localhost:3000/api/workflows/nlp', {
        method: 'POST',
        body: JSON.stringify({ description: 'test workflow' }),
      });

      const response = await POST(req);
      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data).toEqual({ error: 'Unauthorized' });
    });

    it('should include rate limit headers', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);

      const req = new NextRequest('http://localhost:3000/api/workflows/nlp', {
        method: 'POST',
        body: JSON.stringify({ description: 'test workflow' }),
      });

      const response = await POST(req);
      expect(response.headers.get('X-RateLimit-Remaining')).not.toBeNull();
    });

    it('should reject descriptions that are too long', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);

      const longDescription = 'a'.repeat(1001);
      const req = new NextRequest('http://localhost:3000/api/workflows/nlp', {
        method: 'POST',
        body: JSON.stringify({ description: longDescription }),
      });

      const response = await POST(req);
      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toMatch(/too long/i);
    });

    it('should reject names that are too long', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);

      const longName = 'a'.repeat(101);
      const req = new NextRequest('http://localhost:3000/api/workflows/nlp', {
        method: 'POST',
        body: JSON.stringify({ name: longName, description: 'valid description' }),
      });

      const response = await POST(req);
      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toMatch(/too long/i);
    });
  });

  describe('GET /api/workflows/nlp/examples', () => {
    it('should return 401 if not authenticated', async () => {
      vi.mocked(auth).mockResolvedValue(null);

      const response = await GET();
      expect(response.status).toBe(401);
    });

    it('should return examples if authenticated', async () => {
      vi.mocked(auth).mockResolvedValue({ user: { email: 'test@example.com' } } as unknown as never);

      const response = await GET();
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.examples).toBeDefined();
    });
  });
});
