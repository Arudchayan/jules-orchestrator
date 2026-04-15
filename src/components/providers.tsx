"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/toast";
import { useAppStore } from "@/lib/store";
import { toast } from "sonner";
import { useRef, useEffect, useState } from "react";
import type { SchedulerCallbacks } from "@/lib/scheduler-runner";
import type { ScheduledJob, Workflow } from "@/lib/store";

export function Providers({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 60 * 1000,
                retry: 1,
            },
        },
    }));

    return (
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                {children}
                <SchedulerController />
            </ToastProvider>
        </QueryClientProvider>
    );
}

function SchedulerController() {
    const workflows = useAppStore((state) => state.workflows);
    const workflowMapRef = useRef<Map<string, Workflow>>(new Map());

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
                const r = result as { success?: boolean; error?: string };
                if (r.success) {
                    toast.success("Scheduled Job Completed", {
                        description: `Workflow "${workflow?.name || job.workflowId}" finished successfully.`
                    });
                } else {
                    toast.error("Scheduled Job Failed", {
                        description: `Workflow "${workflow?.name || job.workflowId}" failed: ${r.error}`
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
