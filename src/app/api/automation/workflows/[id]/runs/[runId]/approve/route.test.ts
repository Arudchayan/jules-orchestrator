import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/db";
import { executeWorkflowRun } from "@/lib/workflow-engine/run-workflow";

import { POST } from "./route";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    workflow: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    workflowRun: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    stepExecution: {
      update: vi.fn(),
    },
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

vi.mock("@/lib/workflow-engine/run-workflow", () => ({
  executeWorkflowRun: vi.fn().mockResolvedValue({
    runId: "run-1",
    status: "completed",
    context: { variables: {}, sessions: {}, outputs: {}, errors: [] },
  }),
}));

describe("POST /api/automation/workflows/[id]/runs/[runId]/approve", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { email: "ops@example.com" },
    } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      email: "ops@example.com",
      teamMemberships: [],
    } as never);
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue({ id: "wf-1" } as never);
    vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue({
      id: "run-1",
      status: "paused",
      context: JSON.stringify({
        variables: {},
        sessions: {},
        outputs: {},
        errors: [],
        pendingApproval: {
          stepId: "gate",
          message: "Continue to next session?",
          requestedAt: "2026-07-25T07:00:00.000Z",
        },
      }),
      steps: [{ id: "exec-1", stepId: "gate" }],
    } as never);
    vi.mocked(prisma.workflowRun.update).mockResolvedValue({
      id: "run-1",
      workflowId: "wf-1",
      status: "pending",
      startedAt: new Date("2026-07-25T07:00:00.000Z"),
      completedAt: null,
      error: null,
      context: "{}",
      triggeredBy: "manual",
      triggerData: null,
      workflow: { id: "wf-1", name: "Gated" },
    } as never);
    vi.mocked(prisma.stepExecution.update).mockResolvedValue({} as never);
  });

  it("approves a paused run and dispatches resume", async () => {
    const request = new NextRequest("http://localhost/api/automation/workflows/wf-1/runs/run-1/approve", {
      method: "POST",
      body: JSON.stringify({ decision: "approve" }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: "wf-1", runId: "run-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body.run.status).toBe("pending");
    expect(prisma.stepExecution.update).toHaveBeenCalledWith({
      where: { id: "exec-1" },
      data: expect.objectContaining({ status: "success" }),
    });
    expect(executeWorkflowRun).toHaveBeenCalledWith("run-1");
  });

  it("rejects a paused run without resuming", async () => {
    vi.mocked(prisma.workflowRun.update).mockResolvedValue({
      id: "run-1",
      workflowId: "wf-1",
      status: "failed",
      startedAt: new Date("2026-07-25T07:00:00.000Z"),
      completedAt: new Date("2026-07-25T08:00:00.000Z"),
      error: "Rejected from run history",
      context: "{}",
      triggeredBy: "manual",
      triggerData: null,
      workflow: { id: "wf-1", name: "Gated" },
    } as never);

    const request = new NextRequest("http://localhost/api/automation/workflows/wf-1/runs/run-1/approve", {
      method: "POST",
      body: JSON.stringify({ decision: "reject", note: "Rejected from run history" }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: "wf-1", runId: "run-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.run.status).toBe("failed");
    expect(executeWorkflowRun).not.toHaveBeenCalled();
  });

  it("preserves unknown context keys and drops malformed approvals when approving", async () => {
    vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue({
      id: "run-1",
      status: "paused",
      context: JSON.stringify({
        variables: { flag: "yes" },
        sessions: {},
        outputs: {},
        errors: [],
        telemetry: { triggerFingerprint: "fp-1" },
        retryOfRunId: "run-0",
        retriedAt: "2026-09-12T00:00:00.000Z",
        custom: { keep: true },
        approvals: {
          prior: { approved: true, approvedBy: "ops@example.com" },
          badString: "nope",
          badBool: { approved: "yes" },
        },
        pendingApproval: { stepId: 42, message: null },
      }),
      steps: [{ id: "exec-1", stepId: "gate" }],
    } as never);

    const request = new NextRequest("http://localhost/api/automation/workflows/wf-1/runs/run-1/approve", {
      method: "POST",
      body: JSON.stringify({ decision: "approve" }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: "wf-1", runId: "run-1" }),
    });

    expect(response.status).toBe(202);
    const updateCall = vi.mocked(prisma.workflowRun.update).mock.calls[0][0] as {
      data: { context: string };
    };
    const persisted = JSON.parse(updateCall.data.context) as Record<string, unknown>;
    expect(persisted.telemetry).toEqual({ triggerFingerprint: "fp-1" });
    expect(persisted.retryOfRunId).toBe("run-0");
    expect(persisted.retriedAt).toBe("2026-09-12T00:00:00.000Z");
    expect(persisted.custom).toEqual({ keep: true });
    expect(persisted).not.toHaveProperty("pendingApproval");
    expect(persisted.approvals).toMatchObject({
      prior: { approved: true, approvedBy: "ops@example.com" },
      gate: { approved: true, approvedBy: "ops@example.com" },
    });
    expect(persisted.approvals).not.toHaveProperty("badString");
    expect(persisted.approvals).not.toHaveProperty("badBool");
  });
});
