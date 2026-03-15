import type { ScheduledJob } from "@/lib/store";

type ScheduledJobUpdate = Partial<Omit<ScheduledJob, "id" | "workflowId">> & {
    workflowId?: string;
};

const CRON_PRESET_DELAYS: Record<string, { hours?: number; days?: number; weeks?: number; months?: number }> = {
    "0 * * * *": { hours: 1 },
    "0 9 * * *": { days: 1 },
    "0 9 * * 1": { weeks: 1 },
    "0 9 1 * *": { months: 1 },
};

let scheduledJobs: ScheduledJob[] = [];

const addDuration = (date: Date, delta: { hours?: number; days?: number; weeks?: number; months?: number }) => {
    const next = new Date(date);
    if (delta.hours) {
        next.setHours(next.getHours() + delta.hours);
    }
    if (delta.days) {
        next.setDate(next.getDate() + delta.days);
    }
    if (delta.weeks) {
        next.setDate(next.getDate() + delta.weeks * 7);
    }
    if (delta.months) {
        next.setMonth(next.getMonth() + delta.months);
    }
    return next;
};

const computeNextRun = (cron: string, from = new Date()) => {
    const preset = CRON_PRESET_DELAYS[cron];
    const next = addDuration(from, preset ?? { days: 1 });
    return next.toISOString();
};

export const listScheduledJobs = () => scheduledJobs;

export const createScheduledJob = (job: ScheduledJob) => {
    const nextRun = job.nextRun ?? computeNextRun(job.cron);
    const newJob: ScheduledJob = {
        ...job,
        nextRun,
    };
    scheduledJobs = [...scheduledJobs, newJob];
    return newJob;
};

export const updateScheduledJob = (id: string, updates: ScheduledJobUpdate) => {
    const index = scheduledJobs.findIndex((job) => job.id === id);
    if (index === -1) return null;

    const existing = scheduledJobs[index];
    const nextRun = updates.cron
        ? computeNextRun(updates.cron, updates.lastRun ? new Date(updates.lastRun) : new Date())
        : existing.nextRun;
    const updated: ScheduledJob = {
        ...existing,
        ...updates,
        nextRun,
    };

    scheduledJobs = [...scheduledJobs.slice(0, index), updated, ...scheduledJobs.slice(index + 1)];
    return updated;
};

export const deleteScheduledJob = (id: string) => {
    const before = scheduledJobs.length;
    scheduledJobs = scheduledJobs.filter((job) => job.id !== id);
    return scheduledJobs.length < before;
};

const shouldRunJob = (job: ScheduledJob, now: Date) => {
    if (!job.enabled) return false;
    if (!job.nextRun) return true;
    const nextTime = Date.parse(job.nextRun);
    return Number.isNaN(nextTime) ? true : nextTime <= now.getTime();
};

export const runScheduledJobs = () => {
    const now = new Date();
    const runResults: ScheduledJob[] = [];

    scheduledJobs = scheduledJobs.map((job) => {
        if (!shouldRunJob(job, now)) return job;
        const lastRun = now.toISOString();
        const nextRun = computeNextRun(job.cron, now);
        const updated = {
            ...job,
            lastRun,
            nextRun,
        };
        runResults.push(updated);
        return updated;
    });

    return {
        ran: runResults,
        timestamp: now.toISOString(),
    };
};
