import { describe, expect, it, vi, beforeEach } from "vitest";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { executeWorkflowRun } from "@/lib/workflow-engine/run-workflow";

import { POST } from "./route";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: { findUnique: vi.fn() },
    workflow: { findFirst: vi.fn() },
    workflowRun: { findFirst: vi.fn(), create: vi.fn() },
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), child: () => ({ error: vi.fn() }) },
}));

vi.mock("@/lib/workflow-engine/run-workflow", () => ({
  executeWorkflowRun: vi.fn(),
}));

const dbUser = {
  id: "user-1",
  email: "operator@example.com",
  teamMemberships: [],
};

function post() {
  return [
    new Request("http://localhost/api/automation/workflows/wf-1/runs/run-1/retry", {
      method: "POST",
    }) as never,
    { params: Promise.resolve({ id: "wf-1", runId: "run-1" }) } as never,
  ] as const;
}

describe("POST /api/automation/workflows/[id]/runs/[runId]/retry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-1", email: "operator@example.com", name: null, image: null },
    });
    vi.mocked(prisma.user.findUnique).mockResolvedValue(dbUser as never);
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue({
      id: "wf-1",
      name: "Nightly sweep",
    } as never);
    vi.mocked(executeWorkflowRun).mockResolvedValue(undefined as never);
  });

  it("rejects unauthenticated requests with 401", async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const [req, ctx] = post();
    const response = await POST(req, ctx);
    expect(response.status).toBe(401);
  });

  it("returns 404 when the workflow is missing or unreadable", async () => {
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue(null);
    const [req, ctx] = post();
    const response = await POST(req, ctx);
    expect(response.status).toBe(404);
  });

  it("returns 404 for unknown runs", async () => {
    vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue(null);
    const [req, ctx] = post();
    const response = await POST(req, ctx);
    expect(response.status).toBe(404);
    expect(vi.mocked(prisma.workflowRun.create)).not.toHaveBeenCalled();
  });

  it("creates a pending retry linked to the original run with 202 and dispatches it", async () => {
    vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue({
      triggeredBy: "schedule",
      triggerData: JSON.stringify({ cron: "0 2 * * *" }),
      context: JSON.stringify({ attempt: 1 }),
    } as never);
    vi.mocked(prisma.workflowRun.create).mockImplementation(async (args: never) => {
      const data = (args as { data: Record<string, unknown> }).data;
      return {
        id: "run-2",
        workflowId: "wf-1",
        status: "pending",
        startedAt: new Date("2026-09-12T00:00:00.000Z"),
        completedAt: null,
        error: null,
        context: data.context,
        triggeredBy: data.triggeredBy,
        triggerData: data.triggerData,
        workflow: { id: "wf-1", name: "Nightly sweep" },
      } as never;
    });

    const [req, ctx] = post();
    const response = await POST(req, ctx);
    expect(response.status).toBe(202);

    const create = vi.mocked(prisma.workflowRun.create);
    expect(create).toHaveBeenCalledOnce();
    const context = JSON.parse(create.mock.calls[0][0].data.context as string) as Record<
      string,
      unknown
    >;
    expect(context).toMatchObject({ attempt: 1, retryOfRunId: "run-1" });
    expect(context.retriedAt).toEqual(expect.any(String));

    expect(vi.mocked(executeWorkflowRun)).toHaveBeenCalledWith("run-2");
    const body = await response.json();
    expect(body.run).toMatchObject({ id: "run-2", status: "pending" });
  });
});
