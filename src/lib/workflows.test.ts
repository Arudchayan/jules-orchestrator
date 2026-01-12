import { describe, it, expect, vi, beforeEach } from "vitest";
import { executeWorkflow, type WorkflowExecutionOptions } from "./workflows";
import type { Workflow, WorkflowStep } from "./store";
import * as julesApi from "./jules-api";

// Mock the jules-api module
vi.mock("./jules-api", () => ({
    getJulesClient: vi.fn(),
    getSessionId: vi.fn((session) => session.id || "mock-session-id"),
}));

describe("executeWorkflow", () => {
    const createWorkflow = (steps: WorkflowStep[]): Workflow => ({
        id: "test-workflow",
        name: "Test Workflow",
        steps,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    });

    const createSessionStep = (overrides: Partial<WorkflowStep> = {}): WorkflowStep => ({
        id: "step-1",
        type: "session",
        config: {
            prompt: "Test prompt",
            sourceId: "source-123",
        },
        ...overrides,
    });

    const createDelayStep = (delay: number): WorkflowStep => ({
        id: "delay-step",
        type: "delay",
        config: { delay },
    });

    const createConditionStep = (config: Record<string, unknown>): WorkflowStep => ({
        id: "condition-step",
        type: "condition",
        config,
    });

    const createNotificationStep = (message: string): WorkflowStep => ({
        id: "notification-step",
        type: "notification",
        config: { message },
    });

    let mockClient: {
        createSession: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
        mockClient = {
            createSession: vi.fn().mockResolvedValue({
                id: "session-123",
                name: "sessions/session-123",
                url: "https://jules.google.com/sessions/session-123",
                state: "QUEUED",
            }),
        };
        (julesApi.getJulesClient as ReturnType<typeof vi.fn>).mockReturnValue(mockClient);
    });

    it("should return empty result for workflow with no steps", async () => {
        const workflow = createWorkflow([]);
        const result = await executeWorkflow(workflow);

        expect(result.workflowId).toBe("test-workflow");
        expect(result.stepExecutions).toHaveLength(0);
    });

    it("should execute session steps", async () => {
        const workflow = createWorkflow([createSessionStep()]);
        const result = await executeWorkflow(workflow);

        expect(result.stepExecutions).toHaveLength(1);
        expect(result.stepExecutions[0].type).toBe("session");
        expect(result.stepExecutions[0].status).toBe("success");
        expect(mockClient.createSession).toHaveBeenCalledWith({
            prompt: "Test prompt",
            title: "Test Workflow",
            sourceContext: {
                source: "source-123",
            },
            requirePlanApproval: false,
            automationMode: undefined,
        });
    });

    it("should execute delay steps", async () => {
        vi.useFakeTimers();
        const workflow = createWorkflow([createDelayStep(1)]);

        const resultPromise = executeWorkflow(workflow);
        await vi.advanceTimersByTimeAsync(1000);
        const result = await resultPromise;

        expect(result.stepExecutions).toHaveLength(1);
        expect(result.stepExecutions[0].type).toBe("delay");
        expect(result.stepExecutions[0].status).toBe("success");

        vi.useRealTimers();
    });

    it("should execute notification steps", async () => {
        const onNotification = vi.fn();
        const workflow = createWorkflow([createNotificationStep("Test notification")]);

        const result = await executeWorkflow(workflow, { onNotification });

        expect(result.stepExecutions).toHaveLength(1);
        expect(result.stepExecutions[0].type).toBe("notification");
        expect(result.stepExecutions[0].status).toBe("success");
        expect(onNotification).toHaveBeenCalledWith(
            "Test notification",
            expect.any(Object)
        );
    });

    it("should evaluate truthy conditions", async () => {
        const workflow = createWorkflow([
            createConditionStep({
                left: "some-value",
                operator: "truthy",
            }),
        ]);

        const result = await executeWorkflow(workflow);

        expect(result.stepExecutions).toHaveLength(1);
        expect(result.stepExecutions[0].output).toEqual({ result: true });
    });

    it("should evaluate equals conditions", async () => {
        const workflow = createWorkflow([
            createConditionStep({
                left: "hello",
                operator: "equals",
                right: "hello",
            }),
        ]);

        const result = await executeWorkflow(workflow);

        expect(result.stepExecutions[0].output).toEqual({ result: true });
    });

    it("should evaluate not_equals conditions", async () => {
        const workflow = createWorkflow([
            createConditionStep({
                left: "hello",
                operator: "not_equals",
                right: "world",
            }),
        ]);

        const result = await executeWorkflow(workflow);

        expect(result.stepExecutions[0].output).toEqual({ result: true });
    });

    it("should evaluate contains conditions", async () => {
        const workflow = createWorkflow([
            createConditionStep({
                left: "hello world",
                operator: "contains",
                right: "world",
            }),
        ]);

        const result = await executeWorkflow(workflow);

        expect(result.stepExecutions[0].output).toEqual({ result: true });
    });

    it("should throw error for session step without API client", async () => {
        (julesApi.getJulesClient as ReturnType<typeof vi.fn>).mockReturnValue(null);

        const workflow = createWorkflow([createSessionStep()]);

        await expect(executeWorkflow(workflow)).rejects.toThrow(
            "Missing Jules API client"
        );
    });

    it("should throw error for session step without prompt", async () => {
        const workflow = createWorkflow([
            createSessionStep({ config: { sourceId: "source-123" } }),
        ]);

        await expect(executeWorkflow(workflow)).rejects.toThrow(
            "Session steps require a prompt"
        );
    });

    it("should throw error for session step without sourceId", async () => {
        const workflow = createWorkflow([
            createSessionStep({ config: { prompt: "Test" } }),
        ]);

        await expect(executeWorkflow(workflow)).rejects.toThrow(
            "Session steps require a sourceId"
        );
    });

    it("should use source fallback when step doesn't have sourceId", async () => {
        const workflow = createWorkflow([
            createSessionStep({ config: { prompt: "Test" } }),
        ]);

        const options: WorkflowExecutionOptions = {
            sourceFallback: {
                sourceId: "fallback-source",
                branch: "main",
            },
        };

        const result = await executeWorkflow(workflow, options);

        expect(result.stepExecutions[0].status).toBe("success");
        expect(mockClient.createSession).toHaveBeenCalledWith(
            expect.objectContaining({
                sourceContext: expect.objectContaining({
                    source: "fallback-source",
                    githubRepoContext: { startingBranch: "main" },
                }),
            })
        );
    });

    it("should call onSessionCreated callback", async () => {
        const onSessionCreated = vi.fn();
        const workflow = createWorkflow([createSessionStep()]);

        await executeWorkflow(workflow, { onSessionCreated });

        expect(onSessionCreated).toHaveBeenCalledWith(
            expect.objectContaining({ id: "session-123" })
        );
    });

    it("should support abort signal", async () => {
        vi.useFakeTimers();
        const controller = new AbortController();
        const workflow = createWorkflow([createDelayStep(10)]);

        const resultPromise = executeWorkflow(workflow, { signal: controller.signal });

        // Abort after 1 second
        await vi.advanceTimersByTimeAsync(1000);
        controller.abort();

        await expect(resultPromise).rejects.toThrow("aborted");

        vi.useRealTimers();
    });

    it("should execute steps in sequence", async () => {
        const onNotification = vi.fn();
        const workflow = createWorkflow([
            createSessionStep({ id: "step-1" }),
            createNotificationStep("Step 2 notification"),
        ]);

        const result = await executeWorkflow(workflow, { onNotification });

        expect(result.stepExecutions).toHaveLength(2);
        expect(result.stepExecutions[0].stepId).toBe("step-1");
        expect(result.stepExecutions[1].stepId).toBe("notification-step");
    });

    it("should stop execution on step failure", async () => {
        mockClient.createSession.mockRejectedValue(new Error("API Error"));

        const workflow = createWorkflow([
            createSessionStep({ id: "step-1" }),
            createNotificationStep("This should not run"),
        ]);

        await expect(executeWorkflow(workflow)).rejects.toThrow("API Error");
    });

    it("should prevent infinite loops with MAX_STEP_EXECUTIONS", async () => {
        // Create a step that loops back to itself
        const loopStep: WorkflowStep = {
            id: "loop-step",
            type: "notification",
            config: { message: "Loop" },
            nextStepId: "loop-step",
        };

        const workflow = createWorkflow([loopStep]);

        await expect(executeWorkflow(workflow)).rejects.toThrow(
            "maximum step limit"
        );
    });
});
