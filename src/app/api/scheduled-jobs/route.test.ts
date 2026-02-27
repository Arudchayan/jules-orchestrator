
import { describe, it, expect, vi, beforeEach, MockedFunction } from "vitest";
import { GET, POST } from "./route";
import { auth } from "@/auth";
import prisma from "@/lib/db";
import { listScheduledJobs, createScheduledJob } from "@/lib/scheduled-jobs";

// Mock dependencies
vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    workflow: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/scheduled-jobs", () => ({
  listScheduledJobs: vi.fn(),
  createScheduledJob: vi.fn(),
}));

// Define generic mock types to avoid 'any'
type AuthMock = MockedFunction<typeof auth>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PrismaMock = MockedFunction<any>;

describe("Scheduled Jobs API", () => {
  const mockUser = { id: "user-1", email: "test@example.com" };
  const mockSession = { user: mockUser };

  beforeEach(() => {
    vi.clearAllMocks();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (auth as AuthMock).mockResolvedValue(mockSession as any);
    (prisma.user.findUnique as PrismaMock).mockResolvedValue(mockUser);
  });

  describe("GET /api/scheduled-jobs", () => {
    it("should return 401 if not authenticated", async () => {
      (auth as AuthMock).mockResolvedValue(null);
      const response = await GET();
      expect(response.status).toBe(401);
    });

    it("should only return jobs for workflows owned by the user", async () => {
      const allJobs = [
        { id: "job-1", workflowId: "wf-owned", cron: "* * * * *" },
        { id: "job-2", workflowId: "wf-other", cron: "* * * * *" },
      ];

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (listScheduledJobs as MockedFunction<typeof listScheduledJobs>).mockReturnValue(allJobs as any);

      // Mock that the user only owns "wf-owned"
      (prisma.workflow.findMany as PrismaMock).mockResolvedValue([
        { id: "wf-owned" }
      ]);

      const response = await GET();
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(prisma.workflow.findMany).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
        select: { id: true },
      });

      expect(data.jobs).toHaveLength(1);
      expect(data.jobs[0].id).toBe("job-1");
    });
  });

  describe("POST /api/scheduled-jobs", () => {
    it("should return 401 if not authenticated", async () => {
      (auth as AuthMock).mockResolvedValue(null);
      const request = new Request("http://localhost/api/scheduled-jobs", {
        method: "POST",
        body: JSON.stringify({ workflowId: "wf-1", cron: "* * * * *" }),
      });
      const response = await POST(request);
      expect(response.status).toBe(401);
    });

    it("should return 403 if user does not own the workflow", async () => {
      const request = new Request("http://localhost/api/scheduled-jobs", {
        method: "POST",
        body: JSON.stringify({ workflowId: "wf-other", cron: "* * * * *" }),
      });

      // Mock that the workflow exists but is not owned by user (or simply not found for this user)
      (prisma.workflow.findFirst as PrismaMock).mockResolvedValue(null);

      const response = await POST(request);

      expect(response.status).toBe(403);
      expect(createScheduledJob).not.toHaveBeenCalled();
    });

    it("should create job if user owns the workflow", async () => {
      const request = new Request("http://localhost/api/scheduled-jobs", {
        method: "POST",
        body: JSON.stringify({ workflowId: "wf-owned", cron: "* * * * *" }),
      });

      (prisma.workflow.findFirst as PrismaMock).mockResolvedValue({ id: "wf-owned", userId: mockUser.id });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (createScheduledJob as MockedFunction<typeof createScheduledJob>).mockReturnValue({ id: "new-job", workflowId: "wf-owned" } as any);

      const response = await POST(request);

      expect(response.status).toBe(201);
      expect(createScheduledJob).toHaveBeenCalled();
    });
  });
});
