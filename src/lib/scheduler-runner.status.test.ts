import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SchedulerRunner, type SchedulerCallbacks } from "./scheduler-runner";
import type { ScheduledJob, Workflow } from "./store";

describe("SchedulerRunner Status Updates", () => {
    let callbacks: SchedulerCallbacks;
    let runner: SchedulerRunner;

    const mockWorkflow: Workflow = {
        id: "workflow-1",
        name: "Test Workflow",
        steps: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    const createMockJob = (overrides: Partial<ScheduledJob> = {}): ScheduledJob => {
        const now = new Date();
        // Create a cron that matches current time
        const cron = `${now.getMinutes()} ${now.getHours()} * * *`;

        return {
            id: "job-1",
            workflowId: "workflow-1",
            cron,
            enabled: true,
            ...overrides,
        };
    };

    beforeEach(() => {
        callbacks = {
            getJobs: vi.fn().mockReturnValue([]),
            getWorkflow: vi.fn().mockReturnValue(mockWorkflow),
            runWorkflow: vi.fn().mockResolvedValue({ sessionIds: ["session-1"] }),
            updateJob: vi.fn(),
            onJobStart: vi.fn(),
            onJobComplete: vi.fn(),
            onJobError: vi.fn(),
        };
        // Use a very long interval for tests
        runner = new SchedulerRunner(callbacks, 999999999);
    });

    afterEach(() => {
        runner.stop();
    });

    it("should update job with success status when workflow runs successfully", async () => {
        const job = createMockJob();
        (callbacks.getJobs as ReturnType<typeof vi.fn>).mockReturnValue([job]);

        runner.start();

        // Wait for async execution
        await new Promise((r) => setTimeout(r, 10));

        expect(callbacks.runWorkflow).toHaveBeenCalledWith("workflow-1");
        expect(callbacks.updateJob).toHaveBeenCalledWith(
            "job-1",
            expect.objectContaining({
                lastRunStatus: "success",
                lastRunResult: expect.stringContaining("Success: 1 session(s) created"),
            })
        );
    });

    it("should update job with failure status when workflow fails", async () => {
        const job = createMockJob();
        (callbacks.getJobs as ReturnType<typeof vi.fn>).mockReturnValue([job]);

        const errorMessage = "Network error";
        (callbacks.runWorkflow as ReturnType<typeof vi.fn>).mockRejectedValue(new Error(errorMessage));

        runner.start();

        // Wait for async execution
        await new Promise((r) => setTimeout(r, 10));

        expect(callbacks.runWorkflow).toHaveBeenCalledWith("workflow-1");
        expect(callbacks.updateJob).toHaveBeenCalledWith(
            "job-1",
            expect.objectContaining({
                lastRunStatus: "failure",
                lastRunResult: errorMessage,
            })
        );
    });
});
