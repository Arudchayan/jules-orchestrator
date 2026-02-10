import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from './route';
import { NextRequest } from 'next/server';

// Mock auth
vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

// Mock prisma
const {
  mockApprovalUpdate,
  mockApprovalActionCreate,
  mockActivityLogCreate,
  mockFindUnique,
  mockUserFindUnique,
} = vi.hoisted(() => ({
  mockApprovalUpdate: vi.fn(),
  mockApprovalActionCreate: vi.fn(),
  mockActivityLogCreate: vi.fn(),
  mockFindUnique: vi.fn(),
  mockUserFindUnique: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  default: {
    user: {
      findUnique: mockUserFindUnique,
    },
    approvalRequest: {
      findUnique: mockFindUnique,
      update: mockApprovalUpdate,
    },
    approvalAction: {
      create: mockApprovalActionCreate,
    },
    activityLog: {
      create: mockActivityLogCreate,
    },
    $transaction: vi.fn((actions) => Promise.all(actions)),
  },
}));

import { auth } from '@/auth';

describe('Approval Rejection API Security', () => {
  const mockUser = { id: 'user-1', email: 'user@example.com', teamMemberships: [] };
  const mockOtherUser = { id: 'user-2', email: 'other@example.com' };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POST /api/approvals/[id]/reject should return 403 Forbidden if unauthorized', async () => {
    // Setup authenticated user
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(auth).mockResolvedValue({ user: { email: mockUser.email } } as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(mockUserFindUnique).mockResolvedValue(mockUser as any);

    // Setup approval request owned by another user (via workflow)
    const mockApproval = {
      id: 'approval-1',
      status: 'pending',
      workflowRun: {
        workflow: {
          userId: mockOtherUser.id, // Owned by someone else
          teamId: null,
        },
      },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(mockFindUnique).mockResolvedValue(mockApproval as any);
    vi.mocked(mockApprovalUpdate).mockResolvedValue({ ...mockApproval, status: 'rejected' });

    const req = new NextRequest('http://localhost:3000/api/approvals/approval-1/reject', {
      method: 'POST',
    });

    // Execute
    const response = await POST(req, { params: Promise.resolve({ id: 'approval-1' }) });

    // Assert
    expect(response.status).toBe(403);
    expect(mockApprovalUpdate).not.toHaveBeenCalled();
  });

  it('POST /api/approvals/[id]/reject should allow rejection if authorized (owner)', async () => {
    // Setup authenticated user (owner)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(auth).mockResolvedValue({ user: { email: mockUser.email } } as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(mockUserFindUnique).mockResolvedValue(mockUser as any);

    // Setup approval request owned by THIS user
    const mockApproval = {
      id: 'approval-2',
      status: 'pending',
      workflowRun: {
        workflow: {
          userId: mockUser.id, // Owned by same user
          teamId: null,
        },
      },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(mockFindUnique).mockResolvedValue(mockApproval as any);
    vi.mocked(mockApprovalUpdate).mockResolvedValue({ ...mockApproval, status: 'rejected' });

    const req = new NextRequest('http://localhost:3000/api/approvals/approval-2/reject', {
      method: 'POST',
    });

    const response = await POST(req, { params: Promise.resolve({ id: 'approval-2' }) });

    expect(response.status).toBe(200);
    expect(mockApprovalUpdate).toHaveBeenCalled();
  });
});
