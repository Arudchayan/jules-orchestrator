import { describe, it, expect, beforeEach, vi } from "vitest";
import { useAppStore, type Workflow } from "./store";
import { toast } from "sonner";

// Mock dependencies
vi.mock("./jules-api", () => ({
    getJulesClient: vi.fn(() => ({
        createSession: vi.fn(async (opts) => ({
            id: "mock-session-id",
            name: "Mock Session",
            state: "COMPLETED",
            ...opts,
        })),
        listSources: vi.fn(async () => ({ sources: [{ name: "mock-source" }] })),
    })),
    getSessionId: vi.fn((s) => s.id),
}));

vi.mock("sonner", () => ({
    toast: {
        info: vi.fn(),
        success: vi.fn(),
        error: vi.fn(),
        promise: vi.fn((p) => p),
    },
}));

describe("runWorkflow Logic", () => {
    beforeEach(() => {
        useAppStore.setState({
            workflows: [],
            sources: [{ id: "mock-source-id", name: "mock-source" } as any],
        });
        vi.clearAllMocks();
    });

    it("should execute condition (True path) and notification steps", async () => {
        const workflow: Workflow = {
            id: "wf-1",
            name: "Test Workflow",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            steps: [
                {
                    id: "step-1",
                    type: "session",
                    config: { prompt: "Do something" },
                    nextStepId: "step-2",
                },
                {
                    id: "step-2",
                    type: "condition",
                    config: {
                        left: "$lastSessionState",
                        operator: "equals",
                        right: "COMPLETED",
                    },
                    conditionTrueStepId: "step-3",
                    conditionFalseStepId: "step-4",
                },
                {
                    id: "step-3",
                    type: "notification",
                    config: { message: "Success!" },
                },
                {
                    id: "step-4",
                    type: "notification",
                    config: { message: "Failed!" },
                },
            ],
        };

        useAppStore.getState().addWorkflow(workflow);

        const result = await useAppStore.getState().runWorkflow("wf-1");

        expect(result.sessionIds).toHaveLength(1);
        expect(result.skippedSteps).toHaveLength(0);

        // Verify notification
        expect(toast.info).toHaveBeenCalledWith("Success!");
    });

    it("should execute condition (False path)", async () => {
         const workflow: Workflow = {
            id: "wf-2",
            name: "Test Workflow False",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            steps: [
                {
                    id: "step-1",
                    type: "session",
                    config: { prompt: "Do something" },
                    nextStepId: "step-2",
                },
                {
                    id: "step-2",
                    type: "condition",
                    config: {
                        left: "$lastSessionState",
                        operator: "equals",
                        right: "FAILED", // Condition will be false because mock returns COMPLETED
                    },
                    conditionTrueStepId: "step-3",
                    conditionFalseStepId: "step-4",
                },
                {
                    id: "step-3",
                    type: "notification",
                    config: { message: "Success!" },
                },
                {
                    id: "step-4",
                    type: "notification",
                    config: { message: "Failed!" },
                },
            ],
        };

        useAppStore.getState().addWorkflow(workflow);

        const result = await useAppStore.getState().runWorkflow("wf-2");

        expect(result.sessionIds).toHaveLength(1);
        expect(result.skippedSteps).toHaveLength(0);

        // Verify notification
        expect(toast.info).toHaveBeenCalledWith("Failed!");
    });

    it("should respect layoutJson start node", async () => {
        const workflow: Workflow = {
            id: "wf-3",
            name: "Test Layout",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            layoutJson: JSON.stringify({
                edges: [
                    { source: "start", target: "step-2" } // Start explicitly points to step-2
                ]
            }),
            steps: [
                {
                    id: "step-1",
                    type: "notification",
                    config: { message: "Should be skipped" },
                },
                {
                    id: "step-2",
                    type: "notification",
                    config: { message: "Start here" },
                },
            ],
        };

        useAppStore.getState().addWorkflow(workflow);

        await useAppStore.getState().runWorkflow("wf-3");

        expect(toast.info).toHaveBeenCalledWith("Start here");
        expect(toast.info).not.toHaveBeenCalledWith("Should be skipped");
    });
});
