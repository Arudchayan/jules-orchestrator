import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { useAppStore, type Workflow } from "./store";

// Mock dependencies
vi.mock("./jules-api", () => ({
  getJulesClient: vi.fn(() => ({
    createSession: vi.fn().mockResolvedValue({
      id: "session-123",
      name: "Test Session",
      state: "running",
      url: "http://test.url",
    }),
    listSources: vi.fn().mockResolvedValue({ sources: [{ name: "test-source", id: "src-1" }] }),
  })),
  getSessionId: vi.fn((session) => session.id || "mock-session-id"),
}));

vi.mock("sonner", () => ({
  toast: vi.fn(),
}));

import { toast } from "sonner";

describe("Workflow Logic (Notification & Branching)", () => {
  beforeEach(() => {
    useAppStore.setState({
      workflows: [],
      sources: [{ name: "test-source", id: "src-1", githubRepo: { owner: "test", repo: "repo" } } as any],
    });
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("should execute notification steps", async () => {
    const workflow: Workflow = {
      id: "wf-notification",
      name: "Notification Workflow",
      steps: [
        {
          id: "step-1",
          type: "notification",
          config: { message: "Hello World" },
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    useAppStore.getState().addWorkflow(workflow);
    await useAppStore.getState().runWorkflow("wf-notification");

    expect(toast).toHaveBeenCalledWith("Hello World");
  });

  it("should execute condition steps (true branch)", async () => {
    const workflow: Workflow = {
      id: "wf-condition-true",
      name: "Condition True Workflow",
      steps: [
        {
          id: "step-1",
          type: "condition",
          config: { left: "A", operator: "equals", right: "A" },
          conditionTrueStepId: "step-2",
          conditionFalseStepId: "step-3",
        },
        {
          id: "step-2",
          type: "notification",
          config: { message: "True Branch" },
          nextStepId: "step-4"
        },
        {
          id: "step-3",
          type: "notification",
          config: { message: "False Branch" },
          nextStepId: "step-4"
        },
        {
            id: "step-4",
            type: "notification",
            config: { message: "End" }
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    useAppStore.getState().addWorkflow(workflow);
    await useAppStore.getState().runWorkflow("wf-condition-true");

    expect(toast).toHaveBeenCalledWith("True Branch");
    expect(toast).not.toHaveBeenCalledWith("False Branch");
    expect(toast).toHaveBeenCalledWith("End");
  });

  it("should execute condition steps (false branch)", async () => {
    const workflow: Workflow = {
      id: "wf-condition-false",
      name: "Condition False Workflow",
      steps: [
        {
          id: "step-1",
          type: "condition",
          config: { left: "A", operator: "equals", right: "B" },
          conditionTrueStepId: "step-2",
          conditionFalseStepId: "step-3",
        },
        {
          id: "step-2",
          type: "notification",
          config: { message: "True Branch" },
          nextStepId: "step-4"
        },
        {
          id: "step-3",
          type: "notification",
          config: { message: "False Branch" },
          nextStepId: "step-4"
        },
        {
            id: "step-4",
            type: "notification",
            config: { message: "End" }
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    useAppStore.getState().addWorkflow(workflow);
    await useAppStore.getState().runWorkflow("wf-condition-false");

    expect(toast).not.toHaveBeenCalledWith("True Branch");
    expect(toast).toHaveBeenCalledWith("False Branch");
    expect(toast).toHaveBeenCalledWith("End");
  });

  it("should fallback to next step in array if not branching", async () => {
    const workflow: Workflow = {
        id: "wf-linear",
        name: "Linear Workflow",
        steps: [
            {
                id: "step-1",
                type: "notification",
                config: { message: "Step 1" },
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
    await useAppStore.getState().runWorkflow("wf-linear");

    expect(toast).toHaveBeenNthCalledWith(1, "Step 1");
    expect(toast).toHaveBeenNthCalledWith(2, "Step 2");
  });

  it("should prevent infinite loops", async () => {
      const workflow: Workflow = {
          id: "wf-loop",
          name: "Loop Workflow",
          steps: [
              {
                  id: "step-1",
                  type: "notification",
                  config: { message: "Loop" },
                  nextStepId: "step-1" // Infinite loop
              }
          ],
          createdAt: "",
          updatedAt: "",
      };

      useAppStore.getState().addWorkflow(workflow);

      // Should throw or handle gracefully after max steps
      await expect(useAppStore.getState().runWorkflow("wf-loop")).rejects.toThrow(/Maximum execution steps/);
  });
});
