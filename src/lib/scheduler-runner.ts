// Scheduler Runner - Client-side job execution with visibility API support
import { parseCronExpression } from "./scheduler";
import type { ScheduledJob, Workflow } from "./store";

export interface SchedulerCallbacks {
    getJobs: () => ScheduledJob[];
    getWorkflow: (id: string) => Workflow | undefined;
    runWorkflow: (id: string) => Promise<unknown>;
    updateJob: (id: string, updates: Partial<ScheduledJob>) => void;
    onJobStart?: (job: ScheduledJob) => void;
    onJobComplete?: (job: ScheduledJob, result: unknown) => void;
    onJobError?: (job: ScheduledJob, error: Error) => void;
}

export class SchedulerRunner {
    private intervalId: ReturnType<typeof setInterval> | null = null;
    private callbacks: SchedulerCallbacks;
    private runningJobs: Set<string> = new Set();
    private checkIntervalMs: number;

    constructor(callbacks: SchedulerCallbacks, checkIntervalMs = 60000) {
        this.callbacks = callbacks;
        this.checkIntervalMs = checkIntervalMs;
    }

    start() {
        if (this.intervalId) return;

        // Check immediately on start
        this.checkAndRunJobs();

        // Then check every minute
        this.intervalId = setInterval(() => {
            this.checkAndRunJobs();
        }, this.checkIntervalMs);

        // Handle visibility changes to prevent duplicate runs
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", this.handleVisibilityChange);
        }
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        if (typeof document !== "undefined") {
            document.removeEventListener("visibilitychange", this.handleVisibilityChange);
        }
    }

    private handleVisibilityChange = () => {
        if (document.visibilityState === "visible") {
            // When tab becomes visible, check for any missed jobs
            this.checkAndRunJobs();
        }
    };

    private shouldRunJob(job: ScheduledJob, now: Date): boolean {
        if (!job.enabled) return false;
        if (this.runningJobs.has(job.id)) return false;

        const schedule = parseCronExpression(job.cron);
        if (!schedule) return false;

        // Check if current minute matches schedule
        const matches =
            schedule.minutes.has(now.getMinutes()) &&
            schedule.hours.has(now.getHours()) &&
            schedule.days.has(now.getDate()) &&
            schedule.months.has(now.getMonth() + 1) &&
            schedule.weekdays.has(now.getDay());

        if (!matches) return false;

        // Check if we already ran this minute
        if (job.lastRun) {
            const lastRun = new Date(job.lastRun);
            if (
                lastRun.getMinutes() === now.getMinutes() &&
                lastRun.getHours() === now.getHours() &&
                lastRun.getDate() === now.getDate() &&
                lastRun.getMonth() === now.getMonth() &&
                lastRun.getFullYear() === now.getFullYear()
            ) {
                return false;
            }
        }

        return true;
    }

    private async checkAndRunJobs() {
        const now = new Date();
        const jobs = this.callbacks.getJobs();

        for (const job of jobs) {
            if (this.shouldRunJob(job, now)) {
                this.executeJob(job);
            }
        }
    }

    private async executeJob(job: ScheduledJob) {
        const workflow = this.callbacks.getWorkflow(job.workflowId);
        if (!workflow) {
            console.warn(`Scheduler: Workflow ${job.workflowId} not found for job ${job.id}`);
            return;
        }

        this.runningJobs.add(job.id);
        this.callbacks.onJobStart?.(job);

        try {
            const result = await this.callbacks.runWorkflow(job.workflowId);
            
            // Extract a summary from the result (assuming it matches WorkflowRunResult structure)
            const typedResult = result as { sessionIds?: string[] } | null;
            const sessionCount = typedResult?.sessionIds?.length ?? 0;
            const resultSummary = `Success: ${sessionCount} session(s) created`;

            // Get fresh history
            const currentJobs = this.callbacks.getJobs();
            const currentJob = currentJobs.find((j) => j.id === job.id);
            const history = currentJob?.runHistory || [];

            const updatedHistory = [
                {
                    timestamp: new Date().toISOString(),
                    status: "success" as const,
                    message: resultSummary,
                },
                ...history,
            ].slice(0, 10);

            this.callbacks.updateJob(job.id, {
                lastRun: new Date().toISOString(),
                lastRunStatus: "success",
                lastRunResult: resultSummary,
                runHistory: updatedHistory,
            });

            this.callbacks.onJobComplete?.(job, result);
        } catch (error) {
            const err = error instanceof Error ? error : new Error(String(error));
            console.error(`Scheduler: Job ${job.id} failed:`, err);
            
            // Get fresh history
            const currentJobs = this.callbacks.getJobs();
            const currentJob = currentJobs.find((j) => j.id === job.id);
            const history = currentJob?.runHistory || [];

            const updatedHistory = [
                {
                    timestamp: new Date().toISOString(),
                    status: "failure" as const,
                    message: err.message,
                },
                ...history,
            ].slice(0, 10);

            this.callbacks.updateJob(job.id, {
                lastRun: new Date().toISOString(),
                lastRunStatus: "failure",
                lastRunResult: err.message,
                runHistory: updatedHistory,
            });

            this.callbacks.onJobError?.(job, err);
        } finally {
            this.runningJobs.delete(job.id);
        }
    }

    isRunning(): boolean {
        return this.intervalId !== null;
    }

    getRunningJobIds(): string[] {
        return Array.from(this.runningJobs);
    }
}

// Singleton instance for the app
let schedulerInstance: SchedulerRunner | null = null;

export function getSchedulerRunner(callbacks: SchedulerCallbacks): SchedulerRunner {
    if (!schedulerInstance) {
        schedulerInstance = new SchedulerRunner(callbacks);
    }
    return schedulerInstance;
}

export function stopSchedulerRunner() {
    if (schedulerInstance) {
        schedulerInstance.stop();
        schedulerInstance = null;
    }
}
