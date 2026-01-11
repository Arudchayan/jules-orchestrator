"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, GitBranch, Play, Trash2, ChevronDown, ChevronUp, Settings2 } from "lucide-react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Button,
    Input,
    Textarea,
    Badge,
    Modal,
    Spinner,
} from "@/components/ui";
import { useAppStore, type Workflow, type WorkflowStep } from "@/lib/store";

type WorkflowRunState = {
    status: "idle" | "running" | "success" | "error";
    lastRunAt?: string;
    lastSessionId?: string;
    lastNotification?: string;
    error?: string;
};

export default function WorkflowsPage() {
    const { workflows, addWorkflow, updateWorkflow, removeWorkflow, runWorkflow } = useAppStore();
    const [isCreating, setIsCreating] = useState(false);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [validationError, setValidationError] = useState<string | null>(null);

    const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null);
    const [editingStep, setEditingStep] = useState<Partial<WorkflowStep> | null>(null);
    const [runStateByWorkflowId, setRunStateByWorkflowId] = useState<
        Record<string, WorkflowRunState>
    >({});
    const [runStatuses, setRunStatuses] = useState<
        Record<string, { state: "idle" | "running" | "success" | "error"; message?: string }>
    >({});

    const handleCreate = () => {
        if (!name) return;
        const newWorkflow: Workflow = {
            id: crypto.randomUUID(),
            name,
            description,
            steps: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        addWorkflow(newWorkflow);
        setName("");
        setDescription("");
        setIsCreating(false);
    };

    const handleAddStep = (workflowId: string) => {
        setEditingWorkflowId(workflowId);
        setValidationError(null);
        setEditingStep({
            id: crypto.randomUUID(),
            type: "session",
            config: {},
        });
    };

    const handleSaveStep = () => {
        if (!editingWorkflowId || !editingStep || !editingStep.id) return;
        const workflow = workflows.find((w) => w.id === editingWorkflowId);
        if (!workflow) return;

        if (editingStep.type === "condition") {
            const condition = String(editingStep.config?.condition ?? "").trim();
            if (!condition) {
                setValidationError("Condition expression is required.");
                return;
            }
        }

        setValidationError(null);
        const steps = [...workflow.steps];
        const existingIndex = steps.findIndex((s) => s.id === editingStep.id);

        if (existingIndex >= 0) {
            steps[existingIndex] = editingStep as WorkflowStep;
        } else {
            steps.push(editingStep as WorkflowStep);
        }

        updateWorkflow(editingWorkflowId, {
            steps,
            updatedAt: new Date().toISOString(),
        });
        setEditingStep(null);
    };

    const handleRemoveStep = (workflowId: string, stepId: string) => {
        const workflow = workflows.find((w) => w.id === workflowId);
        if (!workflow) return;

        updateWorkflow(workflowId, {
            steps: workflow.steps.filter((s) => s.id !== stepId),
            updatedAt: new Date().toISOString(),
        });
    };

    const handleRunWorkflow = async (workflowId: string) => {
        setRunStateByWorkflowId((prev) => ({
            ...prev,
            [workflowId]: { status: "running" },
        }));
        setRunStatuses((prev) => ({
            ...prev,
            [workflowId]: { state: "running", message: "Starting workflow..." },
        }));

        try {
            const result = await runWorkflow(workflowId);
            const baseMessage = `Started ${result.sessionIds.length} session${result.sessionIds.length === 1 ? "" : "s"}.`;
            const skippedMessage =
                result.skippedSteps.length > 0
                    ? ` Skipped ${result.skippedSteps.length} step${result.skippedSteps.length === 1 ? "" : "s"}.`
                    : "";

            setRunStateByWorkflowId((prev) => ({
                ...prev,
                [workflowId]: {
                    status: "success",
                    lastRunAt: new Date().toISOString(),
                    lastSessionId: result.sessionIds[result.sessionIds.length - 1],
                },
            }));
            setRunStatuses((prev) => ({
                ...prev,
                [workflowId]: {
                    state: "success",
                    message: `${baseMessage}${skippedMessage}`,
                },
            }));
        } catch (error) {
            const message =
                error instanceof Error ? error.message : "Failed to run workflow.";
            setRunStateByWorkflowId((prev) => ({
                ...prev,
                [workflowId]: {
                    status: "error",
                    lastRunAt: new Date().toISOString(),
                    error: message,
                },
            }));
            setRunStatuses((prev) => ({
                ...prev,
                [workflowId]: { state: "error", message },
            }));
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Workflows</h1>
                    <p className="text-white/50 mt-1">Chain tasks together for automation</p>
                </div>
                <Button onClick={() => setIsCreating(true)}>
                    <Plus className="h-5 w-5" />
                    New Workflow
                </Button>
            </div>

            {/* Create Form */}
            {isCreating && (
                <Card className="border-indigo-500/30">
                    <CardHeader>
                        <CardTitle>Create Workflow</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Input
                            placeholder="Workflow name..."
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                        <Textarea
                            placeholder="Description (optional)..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                        <div className="flex gap-2 justify-end">
                            <Button variant="outline" onClick={() => setIsCreating(false)}>
                                Cancel
                            </Button>
                            <Button onClick={handleCreate} disabled={!name}>
                                Create
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Workflows List */}
            {workflows.length > 0 ? (
                <div className="space-y-4">
                    {workflows.map((workflow) => {
                        const runState = runStateByWorkflowId[workflow.id];
                        const status = runState?.status ?? "idle";
                        const statusVariant =
                            status === "success"
                                ? "success"
                                : status === "error"
                                    ? "error"
                                    : status === "running"
                                        ? "warning"
                                        : "secondary";

                        return (
                            <Card key={workflow.id} className="group hover:border-indigo-500/30 transition-all overflow-hidden">
                                <CardContent className="p-0">
                                    {runStatuses[workflow.id]?.message && (
                                        <div
                                            className={`px-5 py-3 text-sm border-b ${runStatuses[workflow.id]?.state === "error"
                                                ? "border-red-500/30 text-red-300 bg-red-500/10"
                                                : runStatuses[workflow.id]?.state === "success"
                                                    ? "border-emerald-500/30 text-emerald-300 bg-emerald-500/10"
                                                    : "border-white/10 text-white/60 bg-white/5"
                                                }`}
                                        >
                                            {runStatuses[workflow.id]?.message}
                                        </div>
                                    )}
                                    <div className="p-5 flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                                                <GitBranch className="h-5 w-5 text-white" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-medium">{workflow.name}</h3>
                                                    <Badge variant={statusVariant}>
                                                        {status === "idle" ? "Idle" : status}
                                                    </Badge>
                                                </div>
                                                <p className="text-sm text-white/50">
                                                    {workflow.steps.length} steps
                                                    {runState?.lastRunAt
                                                        ? ` · Last run ${new Date(
                                                            runState.lastRunAt
                                                        ).toLocaleTimeString()}`
                                                        : ""}
                                                </p>
                                                {runState?.lastNotification && (
                                                    <p className="text-xs text-white/40">
                                                        Notification: {runState.lastNotification}
                                                    </p>
                                                )}
                                                {runState?.lastSessionId && (
                                                    <p className="text-xs text-white/40">
                                                        Session: {runState.lastSessionId}
                                                    </p>
                                                )}
                                                {runState?.error && (
                                                    <p className="text-xs text-red-300">
                                                        {runState.error}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-red-400"
                                                onClick={() => removeWorkflow(workflow.id)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                            <Link href={`/workflows/${workflow.id}`}>
                                                <Button variant="outline" size="sm">
                                                    <Settings2 className="h-4 w-4 mr-2" />
                                                    Visual Editor
                                                </Button>
                                            </Link>
                                            <Button
                                                size="sm"
                                                onClick={() => handleRunWorkflow(workflow.id)}
                                                disabled={runStatuses[workflow.id]?.state === "running"}
                                            >
                                                {runStatuses[workflow.id]?.state === "running" ? (
                                                    <Spinner className="h-4 w-4" />
                                                ) : (
                                                    <Play className="h-4 w-4" />
                                                )}
                                                {runStatuses[workflow.id]?.state === "running" ? "Running..." : "Run"}
                                            </Button>
                                        </div>
                                    </div>

                                    {editingWorkflowId === workflow.id && (
                                        <div className="px-5 pb-5 border-t border-white/5 bg-white/5 animate-in slide-in-from-top-4 duration-200">
                                            <div className="flex items-center justify-between py-4">
                                                <h4 className="text-sm font-semibold uppercase tracking-wider text-white/40">Steps</h4>
                                                <Button size="sm" variant="outline" onClick={() => handleAddStep(workflow.id)}>
                                                    <Plus className="h-3.5 w-3.5" />
                                                    Add Step
                                                </Button>
                                            </div>

                                            <div className="space-y-2">
                                                {workflow.steps.length > 0 ? (
                                                    workflow.steps.map((step, idx) => (
                                                        <div key={step.id} className="flex items-center gap-4 p-3 rounded-lg bg-white/5 border border-white/10 group/step">
                                                            <div className="h-6 w-6 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white/40">
                                                                {idx + 1}
                                                            </div>
                                                            <div className="flex-1">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="font-medium text-sm capitalize">{step.type}</span>
                                                                    <Badge variant="secondary" className="text-[10px] py-0">
                                                                        ID: {step.id.slice(0, 8)}
                                                                    </Badge>
                                                                </div>
                                                            </div>
                                                            <div className="flex gap-1 opacity-0 group-hover/step:opacity-100 transition-opacity">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-7 w-7"
                                                                    onClick={() => {
                                                                        setEditingWorkflowId(workflow.id);
                                                                        setEditingStep(step);
                                                                    }}
                                                                >
                                                                    <Settings2 className="h-3.5 w-3.5" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-7 w-7 text-red-400"
                                                                    onClick={() => handleRemoveStep(workflow.id, step.id)}
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="text-center py-8 border-2 border-dashed border-white/5 rounded-xl">
                                                        <p className="text-sm text-white/30">No steps defined yet</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            ) : !isCreating ? (
                <Card>
                    <CardContent className="py-16 text-center">
                        <GitBranch className="h-12 w-12 text-white/20 mx-auto mb-4" />
                        <p className="text-white/50 mb-4">No workflows yet</p>
                        <p className="text-sm text-white/30 max-w-md mx-auto mb-6">
                            Create workflows to chain multiple Jules sessions together with
                            conditional logic, delays, and notifications.
                        </p>
                        <Button onClick={() => setIsCreating(true)}>
                            <Plus className="h-4 w-4" />
                            Create Your First Workflow
                        </Button>
                    </CardContent>
                </Card>
            ) : null}

            {/* Step Editor Modal */}
            <Modal
                isOpen={!!editingStep}
                onClose={() => {
                    setEditingStep(null);
                    setValidationError(null);
                }}
                title={editingStep && (editingStep.id ? "Edit Step" : "Add Step") || ""}
            >
                <div className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-white/80">Step Type</label>
                        <select
                            value={editingStep?.type}
                            onChange={(e) =>
                                setEditingStep((s) => {
                                    setValidationError(null);
                                    return {
                                        ...s,
                                        type: e.target.value as WorkflowStep["type"],
                                    };
                                })
                            }
                            className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                        >
                            <option value="session">Jules Session</option>
                            <option value="condition">Condition</option>
                            <option value="delay">Delay</option>
                            <option value="notification">Notification</option>
                        </select>
                    </div>

                    {editingStep?.type === "session" && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Prompt Template</label>
                            <Textarea
                                placeholder="Describe the task for this step..."
                                value={(editingStep?.config?.prompt as string) || ""}
                                onChange={(e) =>
                                    setEditingStep((s) => ({
                                        ...s,
                                        config: { ...s?.config, prompt: e.target.value },
                                    }))
                                }
                            />
                            <Input
                                placeholder="Source ID (e.g. sources/abc123)"
                                value={(editingStep?.config?.sourceId as string) || ""}
                                onChange={(e) =>
                                    setEditingStep((s) => ({
                                        ...s,
                                        config: { ...s?.config, sourceId: e.target.value },
                                    }))
                                }
                            />
                            <Input
                                placeholder="Starting branch (optional)"
                                value={(editingStep?.config?.branch as string) || ""}
                                onChange={(e) =>
                                    setEditingStep((s) => ({
                                        ...s,
                                        config: { ...s?.config, branch: e.target.value },
                                    }))
                                }
                            />
                        </div>
                    )}

                    {editingStep?.type === "condition" && (
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-white/80">Left Value</label>
                                <Input
                                    placeholder='Use "$lastSessionState", "$lastStepType", or a literal value'
                                    value={(editingStep?.config?.left as string) || ""}
                                    onChange={(e) =>
                                        setEditingStep((s) => ({
                                            ...s,
                                            config: { ...s?.config, left: e.target.value },
                                        }))
                                    }
                                />
                                <p className="text-xs text-white/40">
                                    Variables: $lastSessionState, $lastSessionId, $lastStepType, $lastStepId
                                </p>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-white/80">Operator</label>
                                <select
                                    value={(editingStep?.config?.operator as string) || "truthy"}
                                    onChange={(e) =>
                                        setEditingStep((s) => ({
                                            ...s,
                                            config: { ...s?.config, operator: e.target.value },
                                        }))
                                    }
                                    className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                                >
                                    <option value="truthy">Truthy (left value exists)</option>
                                    <option value="equals">Equals</option>
                                    <option value="not_equals">Not equals</option>
                                    <option value="contains">Contains</option>
                                    <option value="greater_than">Greater than</option>
                                    <option value="less_than">Less than</option>
                                </select>
                            </div>
                            {(editingStep?.config?.operator as string) !== "truthy" && (
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-white/80">Right Value</label>
                                    <Input
                                        placeholder="Value to compare against"
                                        value={(editingStep?.config?.right as string) || ""}
                                        onChange={(e) =>
                                            setEditingStep((s) => ({
                                                ...s,
                                                config: { ...s?.config, right: e.target.value },
                                            }))
                                        }
                                    />
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-white/80">If True → Step ID</label>
                                    <Input
                                        placeholder="Step ID to jump to if true"
                                        value={(editingStep?.conditionTrueStepId as string) || ""}
                                        onChange={(e) =>
                                            setEditingStep((s) => ({
                                                ...s,
                                                conditionTrueStepId: e.target.value || undefined,
                                            }))
                                        }
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-white/80">If False → Step ID</label>
                                    <Input
                                        placeholder="Step ID to jump to if false"
                                        value={(editingStep?.conditionFalseStepId as string) || ""}
                                        onChange={(e) =>
                                            setEditingStep((s) => ({
                                                ...s,
                                                conditionFalseStepId: e.target.value || undefined,
                                            }))
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {editingStep?.type === "delay" && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Delay (seconds)</label>
                            <Input
                                type="number"
                                min="0"
                                value={(editingStep?.config?.delay as number) || 0}
                                onChange={(e) =>
                                    setEditingStep((s) => ({
                                        ...s,
                                        config: { ...s?.config, delay: parseInt(e.target.value) || 0 },
                                    }))
                                }
                            />
                            <p className="text-xs text-white/40">
                                Pause workflow execution for this many seconds before continuing
                            </p>
                        </div>
                    )}

                    {editingStep?.type === "notification" && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Notification Message</label>
                            <Textarea
                                placeholder="What should the notification say?"
                                value={(editingStep?.config?.message as string) || ""}
                                onChange={(e) =>
                                    setEditingStep((s) => ({
                                        ...s,
                                        config: { ...s?.config, message: e.target.value },
                                    }))
                                }
                            />
                            <p className="text-xs text-white/40">
                                This message will appear as a toast notification when the step executes
                            </p>
                        </div>
                    )}

                    {validationError && (
                        <p className="text-sm text-red-400">{validationError}</p>
                    )}

                    <div className="flex gap-2 justify-end pt-4">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setEditingStep(null);
                                setValidationError(null);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button onClick={handleSaveStep}>Save Step</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
