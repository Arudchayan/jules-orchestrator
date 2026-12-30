import { beforeEach, describe, expect, it, vi } from "vitest";

import prisma from "@/lib/db";

import { executeWorkflowRun } from "./run-workflow";

vi.mock("@/lib/db", () => ({
  default: {
    workflowRun: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    stepExecution: {
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/modules/jules-bridge", () => ({
  getJulesClient: vi.fn(),
  getSessionId: vi.fn(),
}));

vi.mock("../integrations/notifications", () => ({
  notificationService: { send: vi.fn() },
}));

describe("executeWorkflowRun", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.workflowRun.findUnique).mockResolvedValue({
      id: "run-1",
      workflowId: "workflow-1",
      status: "pending",
      startedAt: new Date("2026-07-25T07:00:00.000Z"),
      completedAt: null,
      error: null,
      context: JSON.stringify({
        variables: { workflowId: "workflow-1", flag: "yes" },
        sessions: {},
        outputs: {},
        errors: [],
      }),
      triggeredBy: "manual",
      triggerData: JSON.stringify({ payload: { flag: "yes" } }),
      workflow: {
        id: "workflow-1",
        name: "Durable workflow",
        steps: [
          {
            id: "step-1",
            type: "condition",
            name: "Check flag",
            config: JSON.stringify({ left: "$flag", operator: "equals", right: "yes" }),
            order: 0,
            nextStepId: null,
            conditionTrueStepId: null,
            conditionFalseStepId: null,
          },
        ],
      },
    } as never);
    vi.mocked(prisma.workflowRun.update).mockResolvedValue({} as never);
    vi.mocked(prisma.stepExecution.create).mockResolvedValue({ id: "exec-1" } as never);
    vi.mocked(prisma.stepExecution.update).mockResolvedValue({} as never);
  });

  it("executes an existing durable run and persists step execution rows", async () => {
    const result = await executeWorkflowRun("run-1");

    expect(result).toEqual(
      expect.objectContaining({
        runId: "run-1",
        status: "completed",
      }),
    );
    expect(prisma.workflowRun.update).toHaveBeenCalledWith({
      where: { id: "run-1" },
      data: { status: "running", error: null },
    });
    expect(prisma.stepExecution.create).toHaveBeenCalledWith({
      data: {
        stepId: "step-1",
        runId: "run-1",
        status: "running",
      },
    });
    expect(prisma.stepExecution.update).toHaveBeenCalledWith({
      where: { id: "exec-1" },
      data: expect.objectContaining({
        status: "success",
        output: JSON.stringify({ result: true }),
      }),
    });
    expect(prisma.workflowRun.update).toHaveBeenLastCalledWith({
      where: { id: "run-1" },
      data: expect.objectContaining({
        status: "completed",
        context: expect.stringContaining("\"step-1\""),
      }),
    });
  });

  it("pauses a durable run on a manual approval gate instead of failing", async () => {
    vi.mocked(prisma.workflowRun.findUnique).mockResolvedValue({
      id: "run-approve-1",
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
      triggerData: null,
      workflow: {
        id: "workflow-1",
        name: "Gated chain",
        steps: [
          {
            id: "gate",
            type: "approval",
            name: "Operator approval",
            config: JSON.stringify({ message: "Continue to next Jules session?" }),
            order: 0,
            nextStepId: "notify",
            conditionTrueStepId: null,
            conditionFalseStepId: null,
          },
          {
            id: "notify",
            type: "notify",
            name: "Notify",
            config: JSON.stringify({ message: "Approved", channel: "slack" }),
            order: 1,
            nextStepId: null,
            conditionTrueStepId: null,
            conditionFalseStepId: null,
          },
        ],
      },
    } as never);

    const result = await executeWorkflowRun("run-approve-1");

    expect(result.status).toBe("paused");
    expect(prisma.stepExecution.update).toHaveBeenCalledWith({
      where: { id: "exec-1" },
      data: expect.objectContaining({
        status: "waiting_approval",
      }),
    });
    expect(prisma.workflowRun.update).toHaveBeenLastCalledWith({
      where: { id: "run-approve-1" },
      data: expect.objectContaining({
        status: "paused",
        context: expect.stringContaining("\"pendingApproval\""),
      }),
    });
    expect(prisma.workflowRun.update).not.toHaveBeenCalledWith({
      where: { id: "run-approve-1" },
      data: expect.objectContaining({ status: "failed" }),
    });
  });

  it("resumes from the approval gate after an operator approval is recorded", async () => {
    const { notificationService } = await import("../integrations/notifications");

    vi.mocked(prisma.workflowRun.findUnique).mockResolvedValue({
      id: "run-approve-2",
      workflowId: "workflow-1",
      status: "paused",
      startedAt: new Date("2026-07-25T07:00:00.000Z"),
      completedAt: null,
      error: null,
      context: JSON.stringify({
        variables: { workflowId: "workflow-1" },
        sessions: {},
        outputs: {
          gate: { approved: true, approvedBy: "operator@example.com" },
        },
        errors: [],
        approvals: {
          gate: {
            approved: true,
            approvedBy: "operator@example.com",
            approvedAt: "2026-07-25T08:00:00.000Z",
          },
        },
      }),
      triggeredBy: "manual",
      triggerData: null,
      workflow: {
        id: "workflow-1",
        name: "Gated chain",
        steps: [
          {
            id: "gate",
            type: "approval",
            name: "Operator approval",
            config: JSON.stringify({ message: "Continue?" }),
            order: 0,
            nextStepId: "notify",
            conditionTrueStepId: null,
            conditionFalseStepId: null,
          },
          {
            id: "notify",
            type: "notify",
            name: "Notify",
            config: JSON.stringify({ message: "Approved", channel: "slack" }),
            order: 1,
            nextStepId: null,
            conditionTrueStepId: null,
            conditionFalseStepId: null,
          },
        ],
      },
    } as never);
    vi.mocked(prisma.stepExecution.create)
      .mockResolvedValueOnce({ id: "exec-notify" } as never);

    const result = await executeWorkflowRun("run-approve-2");

    expect(result.status).toBe("completed");
    expect(notificationService.send).toHaveBeenCalled();
    expect(prisma.stepExecution.create).toHaveBeenCalledWith({
      data: {
        stepId: "notify",
        runId: "run-approve-2",
        status: "running",
      },
    });
  });
});
