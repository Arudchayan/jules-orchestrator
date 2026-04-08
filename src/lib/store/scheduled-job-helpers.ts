import { getLastRun, getNextRun } from "../scheduler";
import type { ScheduledJob } from "./types";

export function computeJobSchedule(job: ScheduledJob, now: Date) {
    return {
        lastRun: getLastRun(job.cron, now),
        nextRun: job.enabled ? getNextRun(job.cron, now) : undefined,
    };
}
