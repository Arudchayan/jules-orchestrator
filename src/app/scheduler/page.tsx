"use client";

import { useState } from "react";
import { useAppStore, ScheduledJob } from "@/lib/store";
import { Button, Input, Modal } from "@/components/ui";
import { Plus, Trash2, Save, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";

export default function SchedulerPage() {
    const {
        scheduledJobs,
        addScheduledJob,
        updateScheduledJob,
        removeScheduledJob,
        workflows
    } = useAppStore();

    const [isCreating, setIsCreating] = useState(false);
    const [jobToDelete, setJobToDelete] = useState<string | null>(null);
    const [workflowId, setWorkflowId] = useState("");
    const [cron, setCron] = useState("0 0 * * *");
    const [enabled, setEnabled] = useState(true);

    const handleSave = () => {
        if (!workflowId) return toast.error("Please select a workflow");
        if (!cron) return toast.error("Cron expression is required");

        const newJob: ScheduledJob = {
            id: uuidv4(),
            workflowId,
            cron,
            enabled,
        };

        addScheduledJob(newJob);
        setIsCreating(false);
        resetForm();
        toast.success("Job scheduled");
    };

    const resetForm = () => {
        setWorkflowId("");
        setCron("0 0 * * *");
        setEnabled(true);
    };

    const handleDelete = (id: string) => {
        setJobToDelete(id);
    };

    const confirmDelete = () => {
        if (jobToDelete) {
            removeScheduledJob(jobToDelete);
            toast.success("Job deleted");
            setJobToDelete(null);
        }
    };

    const getWorkflowName = (id: string) => {
        return workflows.find(w => w.id === id)?.name || "Unknown Workflow";
    };

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
                        Autonomous Scheduler
                    </h1>
                    <p className="text-white/50 text-sm mt-1">
                        Configure &quot;Nightly&quot; agents to run checks while you sleep.
                    </p>
                </div>
                <Button onClick={() => setIsCreating(true)} disabled={isCreating}>
                    <Plus className="h-4 w-4 mr-2" />
                    New Job
                </Button>
            </div>

            {isCreating && (
                <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4 animate-in fade-in slide-in-from-top-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs text-white/40 mb-1.5 block">Target Workflow</label>
                            <select
                                value={workflowId}
                                onChange={(e) => setWorkflowId(e.target.value)}
                                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 h-10 text-sm focus:ring-2 focus:ring-indigo-500/50 outline-none"
                            >
                                <option value="">Select a workflow...</option>
                                {workflows.map(w => (
                                    <option key={w.id} value={w.id}>{w.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs text-white/40 mb-1.5 block">Cron Schedule</label>
                            <Input
                                value={cron}
                                onChange={(e) => setCron(e.target.value)}
                                placeholder="e.g. 0 0 * * *"
                                className="bg-black/20 border-white/10 h-10"
                            />
                            <p className="text-[10px] text-white/30 mt-1">
                                Format: Minute Hour Day Month Weekday
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2">
                        <Button variant="ghost" size="sm" onClick={() => { setIsCreating(false); resetForm(); }}>
                            Cancel
                        </Button>
                        <Button size="sm" onClick={handleSave}>
                            <Save className="h-4 w-4 mr-2" />
                            Schedule Job
                        </Button>
                    </div>
                </div>
            )}

            <div className="space-y-3">
                {scheduledJobs.length === 0 && !isCreating && (
                    <div className="text-center py-12 border border-dashed border-white/10 rounded-2xl bg-white/5 mx-auto">
                        <Clock className="mx-auto h-8 w-8 text-white/20 mb-3" />
                        <h3 className="text-sm font-medium text-white/70">No scheduled jobs</h3>
                        <p className="text-xs text-white/40 mt-1 max-w-xs mx-auto">
                            Add a job to run a workflow automatically on a schedule.
                        </p>
                    </div>
                )}

                {scheduledJobs.map(job => (
                    <div
                        key={job.id}
                        className="group flex items-center justify-between p-4 rounded-xl bg-gradient-to-r from-white/5 to-transparent border border-white/5 hover:border-white/10 transition-all"
                    >
                        <div className="flex items-center gap-4">
                            <div className={`h-10 w-10 rounded-full flex items-center justify-center ${job.enabled ? "bg-emerald-500/10 text-emerald-500" : "bg-white/5 text-white/30"}`}>
                                <Clock className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="font-medium text-white">{getWorkflowName(job.workflowId)}</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <code className="text-[10px] bg-black/40 px-1.5 py-0.5 rounded text-indigo-300 font-mono">
                                        {job.cron}
                                    </code>
                                    <span className="text-xs text-white/40">
                                        • Next run: {job.nextRun ? new Date(job.nextRun).toLocaleString() : "Calculated soon..."}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => updateScheduledJob(job.id, { enabled: !job.enabled })}
                                className={job.enabled ? "text-emerald-400 hover:text-emerald-300" : "text-white/40 hover:text-white/60"}
                                title={job.enabled ? "Disable Job" : "Enable Job"}
                            >
                                {job.enabled ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDelete(job.id)}
                                className="text-red-400 hover:text-red-300 hover:bg-red-400/10"
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                ))}
            </div>
            <Modal
                isOpen={!!jobToDelete}
                onClose={() => setJobToDelete(null)}
                title="Delete Scheduled Job"
            >
                <div className="space-y-4">
                    <p className="text-sm text-white/70">
                        Are you sure you want to delete this scheduled job? This action cannot be undone.
                    </p>
                    <div className="flex justify-end gap-3">
                        <Button
                            variant="ghost"
                            onClick={() => setJobToDelete(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={confirmDelete}
                        >
                            Delete
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
