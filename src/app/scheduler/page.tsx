"use client";

import { useEffect, useState } from "react";
import { Plus, Calendar, Clock, Play, Pause, Trash2, Zap } from "lucide-react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Button,
    Input,
    Badge,
} from "@/components/ui";
import { useAppStore, type ScheduledJob } from "@/lib/store";
import { useToast } from "@/components/toast";

const CRON_PRESETS = [
    { label: "Every hour", cron: "0 * * * *" },
    { label: "Daily at 9 AM", cron: "0 9 * * *" },
    { label: "Weekly on Monday", cron: "0 9 * * 1" },
    { label: "Monthly on 1st", cron: "0 9 1 * *" },
];

export default function SchedulerPage() {
    const {
        scheduledJobs,
        workflows,
        addScheduledJob,
        updateScheduledJob,
        removeScheduledJob,
        recalculateScheduledJobs,
        runWorkflow,
    } = useAppStore();
    const [isCreating, setIsCreating] = useState(false);
    const [selectedWorkflow, setSelectedWorkflow] = useState("");
    const [cron, setCron] = useState("0 9 * * *");
    const [runningJobId, setRunningJobId] = useState<string | null>(null);
    const toast = useToast();

    useEffect(() => {
        recalculateScheduledJobs();
        const interval = setInterval(() => {
            recalculateScheduledJobs();
        }, 60000);
        return () => clearInterval(interval);
    }, [recalculateScheduledJobs]);

    const handleRunNow = async (job: ScheduledJob) => {
        const workflow = workflows.find((w) => w.id === job.workflowId);
        if (!workflow) {
            toast.error("Workflow not found", "The linked workflow no longer exists.");
            return;
        }

        setRunningJobId(job.id);
        try {
            const result = await runWorkflow(job.workflowId);
            updateScheduledJob(job.id, { lastRun: new Date().toISOString() });
            toast.success(
                "Workflow executed",
                `Created ${result.sessionIds.length} session(s).`
            );
        } catch (error) {
            const message = error instanceof Error ? error.message : "Unknown error";
            toast.error("Workflow failed", message);
        } finally {
            setRunningJobId(null);
        }
    };

    const handleCreate = () => {
        if (!selectedWorkflow || !cron) return;
        const newJob: ScheduledJob = {
            id: crypto.randomUUID(),
            workflowId: selectedWorkflow,
            cron,
            enabled: true,
        };
        addScheduledJob(newJob);
        setSelectedWorkflow("");
        setCron("0 9 * * *");
        setIsCreating(false);
    };

    const toggleEnabled = (job: ScheduledJob) => {
        updateScheduledJob(job.id, { enabled: !job.enabled });
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Scheduler</h1>
                    <p className="text-white/50 mt-1">Automate workflows on a schedule</p>
                </div>
                <Button onClick={() => setIsCreating(true)} disabled={workflows.length === 0}>
                    <Plus className="h-5 w-5" />
                    New Schedule
                </Button>
            </div>

            {/* Create Form */}
            {isCreating && (
                <Card className="border-indigo-500/30">
                    <CardHeader>
                        <CardTitle>Create Schedule</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Workflow</label>
                            <select
                                value={selectedWorkflow}
                                onChange={(e) => setSelectedWorkflow(e.target.value)}
                                className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                            >
                                <option value="">Select a workflow...</option>
                                {workflows.map((w) => (
                                    <option key={w.id} value={w.id}>
                                        {w.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Schedule</label>
                            <div className="flex flex-wrap gap-2 mb-2">
                                {CRON_PRESETS.map((preset) => (
                                    <Button
                                        key={preset.cron}
                                        variant={cron === preset.cron ? "default" : "outline"}
                                        size="sm"
                                        onClick={() => setCron(preset.cron)}
                                    >
                                        {preset.label}
                                    </Button>
                                ))}
                            </div>
                            <Input
                                placeholder="Cron expression (e.g., 0 9 * * *)"
                                value={cron}
                                onChange={(e) => setCron(e.target.value)}
                            />
                            <p className="text-xs text-white/40">
                                Format: minute hour day month weekday
                            </p>
                        </div>

                        <div className="flex gap-2 justify-end">
                            <Button variant="outline" onClick={() => setIsCreating(false)}>
                                Cancel
                            </Button>
                            <Button onClick={handleCreate} disabled={!selectedWorkflow || !cron}>
                                Create
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Scheduled Jobs List */}
            {scheduledJobs.length > 0 ? (
                <div className="space-y-3">
                    {scheduledJobs.map((job) => {
                        const workflow = workflows.find((w) => w.id === job.workflowId);
                        return (
                            <Card
                                key={job.id}
                                className={`transition-all ${job.enabled ? "border-emerald-500/20" : "opacity-60"
                                    }`}
                            >
                                <CardContent className="p-4 flex items-center gap-4">
                                    <div
                                        className={`h-12 w-12 rounded-xl flex items-center justify-center ${job.enabled
                                                ? "bg-gradient-to-br from-emerald-500 to-teal-600"
                                                : "bg-white/10"
                                            }`}
                                    >
                                        <Calendar className="h-6 w-6 text-white" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-medium">
                                                {workflow?.name || "Unknown Workflow"}
                                            </h3>
                                            <Badge variant={job.enabled ? "success" : "secondary"}>
                                                {job.enabled ? "Active" : "Paused"}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-4 text-sm text-white/50 mt-1">
                                            <span className="flex items-center gap-1">
                                                <Clock className="h-3 w-3" />
                                                {job.cron}
                                            </span>
                                            {job.lastRun && (
                                                <span>
                                                    Last: {new Date(job.lastRun).toLocaleDateString()}
                                                </span>
                                            )}
                                            {job.nextRun && (
                                                <span>
                                                    Next: {new Date(job.nextRun).toLocaleDateString()}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleRunNow(job)}
                                            disabled={runningJobId === job.id}
                                        >
                                            {runningJobId === job.id ? (
                                                <>
                                                    <Zap className="h-4 w-4 animate-pulse" />
                                                    Running...
                                                </>
                                            ) : (
                                                <>
                                                    <Zap className="h-4 w-4" />
                                                    Run Now
                                                </>
                                            )}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => toggleEnabled(job)}
                                        >
                                            {job.enabled ? (
                                                <>
                                                    <Pause className="h-4 w-4" />
                                                    Pause
                                                </>
                                            ) : (
                                                <>
                                                    <Play className="h-4 w-4" />
                                                    Resume
                                                </>
                                            )}
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="text-red-400"
                                            onClick={() => removeScheduledJob(job.id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            ) : !isCreating ? (
                <Card>
                    <CardContent className="py-16 text-center">
                        <Calendar className="h-12 w-12 text-white/20 mx-auto mb-4" />
                        <p className="text-white/50 mb-4">No scheduled jobs</p>
                        <p className="text-sm text-white/30 max-w-md mx-auto mb-6">
                            {workflows.length === 0
                                ? "Create a workflow first, then schedule it to run automatically."
                                : "Schedule workflows to run automatically on a recurring basis."}
                        </p>
                        {workflows.length > 0 && (
                            <Button onClick={() => setIsCreating(true)}>
                                <Plus className="h-4 w-4" />
                                Create Your First Schedule
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : null}
        </div>
    );
}
