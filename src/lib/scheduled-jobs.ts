import { prisma } from "@/lib/db";
import type { ScheduledJob } from "@prisma/client";

type ScheduledJobUpdate = Partial<Omit<ScheduledJob, "id" | "workflowId">> & {
    workflowId?: string;
};

const CRON_PRESET_DELAYS: Record<string, { hours?: number; days?: number; weeks?: number; months?: number }> = {
    "0 * * * *": { hours: 1 },
    "0 9 * * *": { days: 1 },
    "0 9 * * 1": { weeks: 1 },
    "0 9 1 * *": { months: 1 },
};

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
    return next;
};

export const listScheduledJobs = async () => {
    return prisma.scheduledJob.findMany({
        orderBy: { createdAt: 'desc' }
    });
};

export const createScheduledJob = async (job: Omit<ScheduledJob, "id" | "createdAt" | "updatedAt">) => {
    const nextRun = job.nextRun ?? computeNextRun(job.cron);
    return prisma.scheduledJob.create({
        data: {
            ...job,
            nextRun,
        }
    });
};

export const updateScheduledJob = async (id: string, updates: ScheduledJobUpdate) => {
    const existing = await prisma.scheduledJob.findUnique({ where: { id } });
    if (!existing) return null;

    const nextRun = updates.cron
        ? computeNextRun(updates.cron, updates.lastRun ? new Date(updates.lastRun) : new Date())
        : existing.nextRun;

    return prisma.scheduledJob.update({
        where: { id },
        data: {
            ...updates,
            nextRun,
        }
    });
};

export const deleteScheduledJob = async (id: string) => {
    try {
        await prisma.scheduledJob.delete({ where: { id } });
        return true;
    } catch (e) {
        return false;
    }
};

const shouldRunJob = (job: ScheduledJob, now: Date) => {
    if (!job.enabled) return false;
    if (!job.nextRun) return true;
    const nextTime = job.nextRun.getTime();
    return Number.isNaN(nextTime) ? true : nextTime <= now.getTime();
};

export const runScheduledJobs = async () => {
    const now = new Date();
    const runResults: ScheduledJob[] = [];

    // Retrieve all active jobs
    const jobs = await prisma.scheduledJob.findMany({
        where: { enabled: true }
    });

    const updates = [];

    for (const job of jobs) {
        if (!shouldRunJob(job, now)) continue;

        const lastRun = now;
        const nextRun = computeNextRun(job.cron, now);

        updates.push(
            prisma.scheduledJob.update({
                where: { id: job.id },
                data: { lastRun, nextRun }
            })
        );
    }

    if (updates.length > 0) {
        const results = await prisma.$transaction(updates);
        runResults.push(...results);
    }

    return {
        ran: runResults,
        timestamp: now.toISOString(),
    };
};
