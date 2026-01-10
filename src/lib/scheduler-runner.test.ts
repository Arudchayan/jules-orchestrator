import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SchedulerRunner, type SchedulerCallbacks } from "./scheduler-runner";
import type { ScheduledJob, Workflow } from "./store";

describe("SchedulerRunner", () => {
    let callbacks: SchedulerCallbacks;
    let runner: SchedulerRunner;

    const mockWorkflow: Workflow = {
        id: "workflow-1",
        name: "Test Workflow",
        steps: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    const createMockJob = (overrides: Partial<ScheduledJob> = {}): ScheduledJob => ({
        id: "job-1",
        workflowId: "workflow-1",
        cron: "* * * * *", // Every minute
        enabled: true,
        ...overrides,
    });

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
        // Use a very long interval for tests to prevent infinite loops
        runner = new SchedulerRunner(callbacks, 999999999);
    });

    afterEach(() => {
        runner.stop();
    });

    it("should start and stop correctly", () => {
        expect(runner.isRunning()).toBe(false);
        runner.start();
        expect(runner.isRunning()).toBe(true);
        runner.stop();
        expect(runner.isRunning()).toBe(false);
    });

    it("should not start twice", () => {
        runner.start();
        runner.start();
        expect(runner.isRunning()).toBe(true);
    });

    it("should check for jobs immediately on start", () => {
        const job = createMockJob();
        (callbacks.getJobs as ReturnType<typeof vi.fn>).mockReturnValue([job]);

        runner.start();

        expect(callbacks.getJobs).toHaveBeenCalled();
    });

    it("should not run disabled jobs", async () => {
        const job = createMockJob({ enabled: false });
        (callbacks.getJobs as ReturnType<typeof vi.fn>).mockReturnValue([job]);

        runner.start();
        await new Promise((r) => setTimeout(r, 10));

        expect(callbacks.runWorkflow).not.toHaveBeenCalled();
    });

    it("should not run the same job twice in the same minute", async () => {
        const now = new Date();
        const job = createMockJob({
            lastRun: now.toISOString(), // Already ran this minute
        });
        (callbacks.getJobs as ReturnType<typeof vi.fn>).mockReturnValue([job]);

        runner.start();
        await new Promise((r) => setTimeout(r, 10));

        expect(callbacks.runWorkflow).not.toHaveBeenCalled();
    });

    it("should skip jobs with missing workflows", async () => {
        (callbacks.getWorkflow as ReturnType<typeof vi.fn>).mockReturnValue(undefined);

        const job = createMockJob();
        (callbacks.getJobs as ReturnType<typeof vi.fn>).mockReturnValue([job]);

        // Suppress console.warn
        const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

        runner.start();
        await new Promise((r) => setTimeout(r, 10));

        expect(callbacks.runWorkflow).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
    });

    it("should return empty array when no jobs are running", () => {
        expect(runner.getRunningJobIds()).toEqual([]);
    });
});

describe("SchedulerRunner - shouldRunJob logic", () => {
    it("should correctly determine if a job should run based on cron", () => {
        // This tests the shouldRunJob method indirectly by checking
        // that jobs with matching schedules get their workflow run

        const callbacks: SchedulerCallbacks = {
            getJobs: vi.fn().mockReturnValue([]),
            getWorkflow: vi.fn().mockReturnValue({
                id: "workflow-1",
                name: "Test",
                steps: [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            }),
            runWorkflow: vi.fn().mockResolvedValue({ sessionIds: [] }),
            updateJob: vi.fn(),
        };

        const runner = new SchedulerRunner(callbacks, 999999999);

        // A job scheduled for a time that matches current minute should run
        const now = new Date();
        const cronMinute = now.getMinutes();
        const cronHour = now.getHours();

        const matchingJob: ScheduledJob = {
            id: "job-match",
            workflowId: "workflow-1",
            cron: `${cronMinute} ${cronHour} * * *`,
            enabled: true,
        };

        (callbacks.getJobs as ReturnType<typeof vi.fn>).mockReturnValue([matchingJob]);

        runner.start();

        // Should have called runWorkflow for the matching job
        expect(callbacks.runWorkflow).toHaveBeenCalledWith("workflow-1");

        runner.stop();
    });
});
