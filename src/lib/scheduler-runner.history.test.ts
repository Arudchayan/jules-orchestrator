import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SchedulerRunner, type SchedulerCallbacks } from "./scheduler-runner";
import type { ScheduledJob, Workflow } from "./store";

describe("SchedulerRunner History", () => {
    let callbacks: SchedulerCallbacks;
    let runner: SchedulerRunner;
    let jobs: ScheduledJob[] = []; // Shared state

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
        cron: "* * * * *",
        enabled: true,
        runHistory: [],
        ...overrides,
    });

    beforeEach(() => {
        jobs = [createMockJob()]; // Reset jobs

        callbacks = {
            getJobs: vi.fn().mockImplementation(() => jobs), // Return current jobs
            getWorkflow: vi.fn().mockReturnValue(mockWorkflow),
            runWorkflow: vi.fn().mockResolvedValue({ sessionIds: ["session-1"] }),
            updateJob: vi.fn((id, updates) => {
                const job = jobs.find(j => j.id === id);
                if (job) {
                    // Update in place (simulate store)
                    // We must handle runHistory replacement explicitly if needed, but Object.assign works for property replacement
                    Object.assign(job, updates);
                }
            }),
            onJobStart: vi.fn(),
            onJobComplete: vi.fn(),
            onJobError: vi.fn(),
        };
        runner = new SchedulerRunner(callbacks, 100);
    });

    afterEach(() => {
        runner.stop();
    });

    it("should append history on success", async () => {
        runner.start();

        await new Promise(r => setTimeout(r, 150));

        const job = jobs[0];

        expect(job.runHistory).toBeDefined();
        expect(job.runHistory?.length).toBeGreaterThan(0);
        expect(job.runHistory?.[0].status).toBe("success");
    });

    it("should append history on failure", async () => {
        callbacks.runWorkflow = vi.fn().mockRejectedValue(new Error("Failed run"));

        runner.start();
        await new Promise(r => setTimeout(r, 150));

        const job = jobs[0];

        expect(job.runHistory).toBeDefined();
        expect(job.runHistory?.length).toBeGreaterThan(0);
        expect(job.runHistory?.[0].status).toBe("failure");
        expect(job.runHistory?.[0].message).toContain("Failed run");
    });

    it("should limit history to 10 entries", async () => {
        const existingHistory = Array(10).fill(0).map((_, i) => ({
            timestamp: new Date().toISOString(),
            status: "success" as const,
            message: `Run ${i}`
        }));

        // Update the shared jobs array
        jobs = [createMockJob({ runHistory: existingHistory })];

        runner.start();
        await new Promise(r => setTimeout(r, 150));

        const updatedJob = jobs[0];

        expect(updatedJob.runHistory).toBeDefined();
        expect(updatedJob.runHistory?.length).toBe(10);

        // The newest one should be first
        expect(updatedJob.runHistory?.[0].message).toContain("Success");
        // The oldest one (Run 9) should be gone, Run 8 should be last
        expect(updatedJob.runHistory?.[9].message).toBe("Run 8");
    });
});
