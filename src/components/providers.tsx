"use client";

import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from "@tanstack/react-query";
import { useEffect, useState, useRef } from "react";
import { SessionProvider } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { ToastProvider, useToast } from "@/components/toast";
import { getSchedulerRunner, stopSchedulerRunner, type SchedulerCallbacks } from "@/lib/scheduler-runner";
import { CommandMenu } from "@/components/command-menu";
import { toast } from "sonner";

function ThemeController() {
    const theme = useAppStore((state) => state.theme);

    useEffect(() => {
        const root = document.documentElement;

        const applyTheme = (resolvedTheme: "dark" | "light") => {
            root.classList.remove("dark", "light", "system");
            if (theme === "system") {
                root.classList.add("system", resolvedTheme);
            } else {
                root.classList.add(theme);
            }
        };

        if (theme === "system") {
            const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
            const updateSystemTheme = () =>
                applyTheme(mediaQuery.matches ? "dark" : "light");

            updateSystemTheme();
            mediaQuery.addEventListener("change", updateSystemTheme);
            return () => mediaQuery.removeEventListener("change", updateSystemTheme);
        }

        applyTheme(theme);
        return undefined;
    }, [theme]);

    return null;
}

function SchedulerController() {
    const toast = useToast();
    const _scheduledJobs = useAppStore((state) => state.scheduledJobs);
    const _workflows = useAppStore((state) => state.workflows);
    const _runWorkflow = useAppStore((state) => state.runWorkflow);
    const _updateScheduledJob = useAppStore((state) => state.updateScheduledJob);
    const initialized = useRef(false);

    useEffect(() => {
        if (initialized.current) return;
        initialized.current = true;

        let lastWorkflowsArray = useAppStore.getState().workflows;
        let cachedWorkflowsMap = new Map(lastWorkflowsArray.map(w => [w.id, w]));

        const getWorkflowO1 = (id: string) => {
            const currentWorkflows = useAppStore.getState().workflows;
            if (currentWorkflows !== lastWorkflowsArray) {
                lastWorkflowsArray = currentWorkflows;
                cachedWorkflowsMap = new Map(currentWorkflows.map(w => [w.id, w]));
            }
            return cachedWorkflowsMap.get(id);
        };

        const callbacks: SchedulerCallbacks = {
            getJobs: () => useAppStore.getState().scheduledJobs,
            getWorkflow: getWorkflowO1,
            runWorkflow: (id) => useAppStore.getState().runWorkflow(id),
            updateJob: (id, updates) => useAppStore.getState().updateScheduledJob(id, updates),
            onJobStart: (job) => {
                const workflow = getWorkflowO1(job.workflowId);
                toast.info("Scheduled Job Started", `Running workflow: ${workflow?.name || job.workflowId}`);
            },
            onJobComplete: (job, result) => {
                const workflow = getWorkflowO1(job.workflowId);
                const typedResult = result as { sessionIds?: string[] } | null;
                const sessionCount = typedResult?.sessionIds?.length ?? 0;
                toast.success(
                    "Scheduled Job Completed",
                    `${workflow?.name || "Workflow"} finished. Created ${sessionCount} session(s).`
                );
            },
            onJobError: (job, error) => {
                const workflow = getWorkflowO1(job.workflowId);
                toast.error(
                    "Scheduled Job Failed",
                    `${workflow?.name || "Workflow"} failed: ${error.message}`
                );
            },
        };

        const runner = getSchedulerRunner(callbacks);
        runner.start();

        return () => {
            stopSchedulerRunner();
        };
    }, [toast]);

    return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        document.body.setAttribute('data-hydrated', 'true');
    }, []);

    const [queryClient] = useState(
        () => {
            const handleGlobalError = (error: unknown) => {
                const message =
                    error instanceof Error ? error.message : typeof error === "string" ? error : ""
                const status = (error as { status?: number })?.status
                const rateLimited =
                    status === 429 ||
                    message.includes("429") ||
                    message.toLowerCase().includes("too many requests")
                if (rateLimited) {
                    toast.error("Rate limit exceeded. Please wait a moment before trying again.", {
                        id: "global-rate-limit-toast",
                        duration: 5000,
                    })
                }
            }

            return new QueryClient({
                queryCache: new QueryCache({
                    onError: handleGlobalError,
                }),
                mutationCache: new MutationCache({
                    onError: handleGlobalError,
                }),
                defaultOptions: {
                    queries: {
                        staleTime: 30 * 1000, // 30 seconds
                        refetchInterval: 30 * 1000, // Poll every 30 seconds
                        retry: (failureCount, error: unknown) => {
                            const err = error as { status?: number, message?: string };
                            if (err?.status === 429 || err?.message?.includes("429")) return false;
                            return failureCount < 3;
                        }
                    },
                },
            });
        }
    );

    return (
        <SessionProvider>
            <QueryClientProvider client={queryClient}>
                <ToastProvider>
                    <ThemeController />
                    <SchedulerController />
                    <CommandMenu />
                    {children}
                </ToastProvider>
            </QueryClientProvider>
        </SessionProvider>
    );
}
