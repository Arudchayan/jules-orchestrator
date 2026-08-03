import { describe, it, expect, vi, beforeEach } from 'vitest';
import { recordSecretIncident, DetectedSecret } from './secret-scanning';
import prisma from '@/lib/db';

// Mock prisma
vi.mock('@/lib/db', () => ({
  default: {
    activityLog: {
      create: vi.fn(),
      createMany: vi.fn(),
    },
  },
}));

describe('recordSecretIncident', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockSecrets: DetectedSecret[] = [
    {
      type: 'aws_access_key',
      value: 'AKIA...',
      file: 'src/config.ts',
      line: 10,
      commit: 'abc1234',
      confidence: 'high',
      detector: 'pattern_match',
    },
    {
      type: 'aws_secret_key',
      value: 'secret...',
      file: 'src/config.ts',
      line: 11,
      commit: 'abc1234',
      confidence: 'medium',
      detector: 'pattern_match',
    },
  ];

  it('should call prisma.activityLog.createMany once for all secrets', async () => {
    await recordSecretIncident('owner', 'repo', mockSecrets, 'session-123');

    expect(prisma.activityLog.create).not.toHaveBeenCalled();
    expect(prisma.activityLog.createMany).toHaveBeenCalledTimes(1);

    // Verify arguments
    expect(prisma.activityLog.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
            type: "security",
            action: "secret_detected",
            entityId: "owner/repo/src/config.ts:10",
        }),
        expect.objectContaining({
            type: "security",
            action: "secret_detected",
            entityId: "owner/repo/src/config.ts:11",
        })
      ])
    });
  });

  it('should not call createMany if secrets array is empty', async () => {
    await recordSecretIncident('owner', 'repo', [], 'session-123');
    expect(prisma.activityLog.createMany).not.toHaveBeenCalled();
    expect(prisma.activityLog.create).not.toHaveBeenCalled();
  });
});
