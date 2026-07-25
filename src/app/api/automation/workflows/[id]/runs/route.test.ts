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
      create: vi.fn(),
      findFirst: vi.fn(),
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

describe("POST /api/automation/workflows/[id]/runs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { email: "operator@example.com" },
    } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      email: "operator@example.com",
      teamMemberships: [],
    } as never);
    vi.mocked(prisma.workflow.findFirst).mockResolvedValue({
      id: "workflow-1",
      name: "Durable triage",
    } as never);
    vi.mocked(prisma.workflowRun.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.workflowRun.create).mockResolvedValue({
      id: "run-1",
      workflowId: "workflow-1",
      status: "pending",
      startedAt: new Date("2026-07-25T07:00:00.000Z"),
      completedAt: null,
      error: null,
      context: JSON.stringify({
        variables: { workflowId: "workflow-1" },
        sessions: {},
        outputs: {},
        errors: [],
      }),
      triggeredBy: "manual",
      triggerData: JSON.stringify({
        payload: { source: "test" },
        triggerFingerprint: "{\"source\":\"test\"}",
      }),
      workflow: { id: "workflow-1", name: "Durable triage" },
    } as never);
  });

  it("dispatches durable workflow execution after creating the run", async () => {
    const request = new NextRequest("http://localhost/api/automation/workflows/workflow-1/runs", {
      method: "POST",
      body: JSON.stringify({
        trigger: "manual",
        payload: { source: "test" },
      }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: "workflow-1" }),
    });

    expect(response.status).toBe(202);
    expect(prisma.workflowRun.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workflowId: "workflow-1",
          status: "pending",
        }),
      }),
    );
    expect(executeWorkflowRun).toHaveBeenCalledWith("run-1");
  });
});
