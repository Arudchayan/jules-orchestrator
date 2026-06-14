import { describe, it, expect, vi, beforeEach } from "vitest";
import { useAppStore, type Workflow } from "./store";
import * as JulesApi from "./jules-api";
import { toast } from "sonner";

// Mock toast
vi.mock("sonner", () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock Jules API Client
const mockCreateSession = vi.fn();
const mockListSources = vi.fn();

// Use unknown as intermediate cast to satisfy TS without using explicit any
vi.spyOn(JulesApi, "getJulesClient").mockReturnValue({
  createSession: mockCreateSession,
  listSources: mockListSources,
} as unknown as JulesApi.JulesClient);

vi.spyOn(JulesApi, "getSessionId").mockReturnValue("session-123");

describe("Workflow Engine", () => {
  beforeEach(() => {
    useAppStore.setState({
      workflows: [],
      // Mock source with necessary properties
      sources: [{
          name: "test-source",
          id: "src-1",
          githubRepo: {
              owner: "test",
              repo: "test",
              isPrivate: false,
              defaultBranch: { displayName: "main" }
          }
      }],
    });
    vi.clearAllMocks();
    mockCreateSession.mockResolvedValue({ id: "session-123", state: "COMPLETED" });
    mockListSources.mockResolvedValue({ sources: [{ name: "test-source" }] });
  });

  it("should run a linear workflow with notification", async () => {
    const workflow: Workflow = {
      id: "wf-linear",
      name: "Linear Workflow",
      steps: [
        {
          id: "step-1",
          type: "notification",
          config: { message: "Hello World" },
          nextStepId: "step-2",
        },
        {
          id: "step-2",
          type: "session",
          config: { prompt: "Do something" },
        },
      ],
      createdAt: "",
      updatedAt: "",
    };

    useAppStore.getState().addWorkflow(workflow);

    const result = await useAppStore.getState().runWorkflow("wf-linear");

    expect(toast.info).toHaveBeenCalledWith("Hello World", expect.anything());
    expect(mockCreateSession).toHaveBeenCalledTimes(1);
    expect(result.sessionIds).toContain("session-123");
    expect(result.notifications).toContain("Hello World");
  });

  it("should continue through multiple sequential steps", async () => {
    const workflow: Workflow = {
      id: "wf-long-linear",
      name: "Long Linear Workflow",
      steps: [
        {
          id: "step-1",
          type: "notification",
          config: { message: "Step 1" },
          nextStepId: "step-2",
        },
        {
          id: "step-2",
          type: "notification",
          config: { message: "Step 2" },
          nextStepId: "step-3",
        },
        {
          id: "step-3",
          type: "notification",
          config: { message: "Step 3" },
        },
      ],
      createdAt: "",
      updatedAt: "",
    };

    useAppStore.getState().addWorkflow(workflow);

    const result = await useAppStore.getState().runWorkflow("wf-long-linear");

    expect(result.notifications).toEqual(["Step 1", "Step 2", "Step 3"]);
    expect(toast.info).toHaveBeenCalledTimes(3);
  });

  it("should branch correctly on condition (True)", async () => {
    const workflow: Workflow = {
      id: "wf-branch-true",
      name: "Branch True",
      steps: [
        {
          id: "start",
          type: "condition",
          config: { left: "A", operator: "equals", right: "A" },
          conditionTrueStepId: "step-true",
          conditionFalseStepId: "step-false",
        },
        {
          id: "step-true",
          type: "notification",
          config: { message: "True Path" },
        },
        {
          id: "step-false",
          type: "notification",
          config: { message: "False Path" },
        },
      ],
      createdAt: "",
      updatedAt: "",
    };

    useAppStore.getState().addWorkflow(workflow);
    await useAppStore.getState().runWorkflow("wf-branch-true");

    expect(toast.info).toHaveBeenCalledWith("True Path", expect.anything());
    expect(toast.info).not.toHaveBeenCalledWith("False Path", expect.anything());
  });

  it("should branch correctly on condition (False)", async () => {
    const workflow: Workflow = {
      id: "wf-branch-false",
      name: "Branch False",
      steps: [
        {
          id: "start",
          type: "condition",
          config: { left: "A", operator: "equals", right: "B" },
          conditionTrueStepId: "step-true",
          conditionFalseStepId: "step-false",
        },
        {
          id: "step-true",
          type: "notification",
          config: { message: "True Path" },
        },
        {
          id: "step-false",
          type: "notification",
          config: { message: "False Path" },
        },
      ],
      createdAt: "",
      updatedAt: "",
    };

    useAppStore.getState().addWorkflow(workflow);
    await useAppStore.getState().runWorkflow("wf-branch-false");

    expect(toast.info).toHaveBeenCalledWith("False Path", expect.anything());
    expect(toast.info).not.toHaveBeenCalledWith("True Path", expect.anything());
  });

  it("should support linear fallback if nextStepId is missing", async () => {
     const workflow: Workflow = {
      id: "wf-fallback",
      name: "Fallback",
      steps: [
        {
          id: "step-1",
          type: "notification",
          config: { message: "Step 1" },
          // No nextStepId
        },
        {
          id: "step-2",
          type: "notification",
          config: { message: "Step 2" },
        },
      ],
      createdAt: "",
      updatedAt: "",
    };

    useAppStore.getState().addWorkflow(workflow);
    await useAppStore.getState().runWorkflow("wf-fallback");

    expect(toast.info).toHaveBeenCalledWith("Step 1", expect.anything());
    expect(toast.info).toHaveBeenCalledWith("Step 2", expect.anything());
  });

  it("should reject workflows with cycles during creation", async () => {
    const cyclicWorkflow = {
      id: "wf-loop",
      name: "Loop Workflow",
      steps: [
        {
          id: "step1",
          type: "delay",
          config: { delay: 1 },
          nextStepId: "step2",
        },
        {
          id: "step2",
          type: "delay",
          config: { delay: 1 },
          nextStepId: "step1",
        },
      ],
    } as Workflow;

    expect(() => {
      useAppStore.getState().addWorkflow(cyclicWorkflow);
    }).toThrow("Workflow contains infinite loops (cycles) and cannot be saved.");
  });

  it("should evaluate $lastSessionState correctly", async () => {
      // Setup mock to return specific state
      mockCreateSession.mockResolvedValueOnce({ id: "s1", state: "FAILED" });

      const workflow: Workflow = {
      id: "wf-session-check",
      name: "Session Check",
      steps: [
        {
            id: "s1",
            type: "session",
            config: { prompt: "Fail me" },
            nextStepId: "check"
        },
        {
            id: "check",
            type: "condition",
            config: { left: "$lastSessionState", operator: "equals", right: "FAILED" },
            conditionTrueStepId: "alert",
            conditionFalseStepId: "ok"
        },
        {
            id: "alert",
            type: "notification",
            config: { message: "Alert!" }
        },
        {
            id: "ok",
            type: "notification",
            config: { message: "OK" }
        }
      ],
      createdAt: "",
      updatedAt: "",
    };

    useAppStore.getState().addWorkflow(workflow);
    await useAppStore.getState().runWorkflow("wf-session-check");

    expect(toast.info).toHaveBeenCalledWith("Alert!", expect.anything());
  });
});

import { executeWorkflow } from "./workflow-engine";

vi.mock("@/lib/db", () => {
  return {
    default: {
      workflowRun: {
        create: vi.fn().mockResolvedValue({ id: "run-1" }),
        update: vi.fn(),
      },
      stepExecution: {
        create: vi.fn().mockResolvedValue({ id: "exec-1" }),
        update: vi.fn(),
      }
    }
  };
});

describe("executeWorkflow direct tests", () => {
  it("should immediately abort during a retry step backoff delay", async () => {
    const workflow: import("./workflow-engine").Workflow = {
      id: "wf-retry-abort",
      name: "Retry Abort",
      steps: [
        {
          id: "step-1",
          type: "retry",
          config: { maxRetries: 5, backoffMs: 10000 },
        },
      ],
    };

    const controller = new AbortController();

    // Start workflow
    const resultPromise = executeWorkflow(workflow, { signal: controller.signal });

    // Abort it quickly before 10000ms passes
    setTimeout(() => controller.abort(), 10);

    const result = await resultPromise;
    expect(result.status).toBe("failed");
    expect(result.context.errors.some((e: string) => e.includes("Workflow aborted"))).toBe(true);
  });
});
