"use client";

import { useEffect, useRef } from "react";
import { useAppStore } from "@/lib/store";
import { isDue } from "@/lib/scheduler";
import { toast } from "sonner";
import { getNextRun } from "@/lib/scheduler";

export function JobRunner() {
    const { scheduledJobs, runWorkflow, updateScheduledJob } = useAppStore();
    const lastCheckRef = useRef<number | null>(null);

    useEffect(() => {
        // Initialize lastCheckRef inside effect to avoid impure render
        // This is not necessary for hydration but good practice
        if (lastCheckRef.current === null) {
            lastCheckRef.current = Date.now();
        }

        const checkJobs = async () => {
            const now = new Date();
            // Debounce checks to valid minute boundaries to avoid double-firing
            if (now.getSeconds() > 5) return;

            for (const job of scheduledJobs) {
                if (!job.enabled) continue;

                if (isDue(job.cron, now)) {
                    // Check if we haven't already run this job this minute (simple protection)
                    const lastRunTime = job.lastRun ? new Date(job.lastRun).getTime() : 0;
                    const timeSinceLastRun = now.getTime() - lastRunTime;

                    if (timeSinceLastRun > 60000) {
                        try {
                            console.log(`[JobRunner] Executing job ${job.id} (Workflow: ${job.workflowId})`);
                            toast.info(`Starting scheduled workflow...`);

                            // Execute workflow
                            await runWorkflow(job.workflowId);

                            // Update job stats
                            updateScheduledJob(job.id, {
                                lastRun: now.toISOString(),
                                nextRun: getNextRun(job.cron, now)
                            });

                            // Update last check time
                            lastCheckRef.current = now.getTime();

                            toast.success(`Scheduled job completed successfully.`);
                        } catch (error) {
                            console.error(`[JobRunner] Job ${job.id} failed:`, error);
                            toast.error(`Scheduled job failed: ${(error as Error).message}`);
                        }
                    }
                }
            }
        };

        const intervalId = setInterval(checkJobs, 10000); // Check every 10 seconds
        return () => clearInterval(intervalId);
    }, [scheduledJobs, runWorkflow, updateScheduledJob]);

    return null; // Headless component
}
