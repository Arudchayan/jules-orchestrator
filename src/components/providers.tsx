"use client";

import { useAppStore } from "@/lib/store";
import { toast } from "sonner";
import { useEffect, useRef } from "react";
import { SchedulerCallbacks } from "@/lib/scheduler-engine";

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <>
            {children}
            <SchedulerController />
        </>
    );
}

function SchedulerController() {
    const workflows = useAppStore((state) => state.workflows);
    const workflowMapRef = useRef<Map<string, any>>(new Map());

    // ⚡ PERFORMANCE OPTIMIZATION: maintain O(1) lookup Map
    // synchronized with the workflows array.
    useEffect(() => {
        workflowMapRef.current = new Map(workflows.map(w => [w.id, w]));
    }, [workflows]);

    useEffect(() => {
        const callbacks: SchedulerCallbacks = {
            getJobs: () => useAppStore.getState().scheduledJobs,
            getWorkflow: (id) => workflowMapRef.current.get(id),
            runWorkflow: (id) => useAppStore.getState().runWorkflow(id),
            updateJob: (id, updates) => useAppStore.getState().updateScheduledJob(id, updates),
            onJobStart: (job) => {
                const workflow = workflowMapRef.current.get(job.workflowId);
                toast.info("Scheduled Job Started", {
                    description: `Running workflow: ${workflow?.name || job.workflowId}`
                });
            },
            onJobComplete: (job, result) => {
                const workflow = workflowMapRef.current.get(job.workflowId);
                if (result.success) {
                    toast.success("Scheduled Job Completed", {
                        description: `Workflow "${workflow?.name || job.workflowId}" finished successfully.`
                    });
                } else {
                    toast.error("Scheduled Job Failed", {
                        description: `Workflow "${workflow?.name || job.workflowId}" failed: ${result.error}`
                    });
                }
            },
        };

        // Initialize scheduler engine with callbacks
        // In a real app, this would be a singleton or managed by a specialized hook
        (window as any)._schedulerCallbacks = callbacks;

        return () => {
            delete (window as any)._schedulerCallbacks;
        };
    }, []);

    return null;
}
