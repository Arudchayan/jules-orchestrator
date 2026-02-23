import { describe, it, expect, vi, beforeEach } from "vitest";
import { useAppStore, type Workflow, type WorkflowStep } from "./store";
import * as julesApi from "./jules-api";
import { toast } from "sonner";

// Mock the jules-api module
vi.mock("./jules-api", () => ({
    getJulesClient: vi.fn(),
    getSessionId: vi.fn((session) => session.id || "mock-session-id"),
}));

// Mock sonner toast
vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        info: vi.fn(),
        error: vi.fn(),
    },
}));

describe("Store Workflow Logic", () => {
    let mockClient: {
        createSession: ReturnType<typeof vi.fn>;
        listSources: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
        // Reset store state
        useAppStore.setState({
            workflows: [],
            sources: [{
                name: "test-source",
                githubRepo: {
                    owner: "test",
                    repo: "test",
                    defaultBranch: { displayName: "main" }
                }
            } as any],
        });

        mockClient = {
            createSession: vi.fn().mockResolvedValue({
                id: "session-123",
                name: "sessions/session-123",
                url: "https://jules.google.com/sessions/session-123",
                state: "QUEUED",
            }),
            listSources: vi.fn().mockResolvedValue({ sources: [] }),
        };
        (julesApi.getJulesClient as ReturnType<typeof vi.fn>).mockReturnValue(mockClient);

        vi.clearAllMocks();
    });

    it("successfully executes notification steps", async () => {
        const workflow: Workflow = {
            id: "test-workflow",
            name: "Test Workflow",
            steps: [
                {
                    id: "step-1",
                    type: "notification",
                    config: { message: "Hello World" },
                } as WorkflowStep,
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        useAppStore.getState().addWorkflow(workflow);
        const result = await useAppStore.getState().runWorkflow("test-workflow");

        // Should NOT be skipped
        const skippedNotification = result.skippedSteps.find(s => s.type === "notification");
        expect(skippedNotification).toBeUndefined();

        // Should call toast.info
        expect(toast.info).toHaveBeenCalledWith(
            "Workflow Notification",
            expect.objectContaining({ description: "Hello World" })
        );
    });

    it("successfully executes condition steps", async () => {
        const workflow: Workflow = {
            id: "test-workflow-condition",
            name: "Test Workflow Condition",
            steps: [
                {
                    id: "step-1",
                    type: "condition",
                    config: { left: "true", operator: "truthy" },
                } as WorkflowStep,
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        useAppStore.getState().addWorkflow(workflow);
        const result = await useAppStore.getState().runWorkflow("test-workflow-condition");

        // Should NOT be skipped
        const skippedCondition = result.skippedSteps.find(s => s.type === "condition");
        expect(skippedCondition).toBeUndefined();
    });
});
