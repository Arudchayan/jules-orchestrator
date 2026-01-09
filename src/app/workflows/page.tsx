"use client";

import { useMemo, useState } from "react";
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
} from "@/components/ui";
import { useAppStore, type Workflow, type WorkflowStep } from "@/lib/store";

type WorkflowValidation = {
    errors: string[];
    warnings: string[];
};

const shortStepId = (id: string) => id.slice(0, 8);

const validateWorkflowSteps = (steps: WorkflowStep[]): WorkflowValidation => {
    const errors = new Set<string>();
    const warnings = new Set<string>();
    const ids = new Set(steps.map((step) => step.id));
    const edges = new Map<string, string[]>();
    const incomingCounts = new Map<string, number>();

    steps.forEach((step) => {
        incomingCounts.set(step.id, 0);
        const targets: string[] = [];

        if (step.type === "condition") {
            if (step.conditionTrueStepId) {
                targets.push(step.conditionTrueStepId);
            } else {
                warnings.add(`Condition step ${shortStepId(step.id)} is missing a true branch.`);
            }

            if (step.conditionFalseStepId) {
                targets.push(step.conditionFalseStepId);
            } else {
                warnings.add(`Condition step ${shortStepId(step.id)} is missing a false branch.`);
            }
        } else if (step.nextStepId) {
            targets.push(step.nextStepId);
        }

        edges.set(step.id, targets);

        targets.forEach((target) => {
            if (!ids.has(target)) {
                errors.add(
                    `Step ${shortStepId(step.id)} references missing step ${shortStepId(target)}.`
                );
                return;
            }

            incomingCounts.set(target, (incomingCounts.get(target) ?? 0) + 1);
        });
    });

    const visiting = new Set<string>();
    const visited = new Set<string>();
    const cycleNodes = new Set<string>();

    const walk = (stepId: string) => {
        if (visited.has(stepId)) {
            return;
        }

        if (visiting.has(stepId)) {
            cycleNodes.add(stepId);
            return;
        }

        visiting.add(stepId);
        const targets = edges.get(stepId) ?? [];
        targets.forEach((target) => {
            if (!ids.has(target)) return;
            if (visiting.has(target)) {
                cycleNodes.add(stepId);
                cycleNodes.add(target);
                return;
            }
            walk(target);
        });
        visiting.delete(stepId);
        visited.add(stepId);
    };

    steps.forEach((step) => walk(step.id));

    if (cycleNodes.size > 0) {
        errors.add(
            `Cycle detected involving steps ${[...cycleNodes].map(shortStepId).join(", ")}.`
        );
    }

    const startSteps = steps.filter((step) => (incomingCounts.get(step.id) ?? 0) === 0);

    if (steps.length > 0 && startSteps.length === 0) {
        warnings.add("No starting step found (every step has an incoming edge).");
    }

    if (startSteps.length > 1) {
        warnings.add(
            `Multiple starting steps found: ${startSteps
                .map((step) => shortStepId(step.id))
                .join(", ")}.`
        );
    }

    if (startSteps.length > 0) {
        const reachable = new Set<string>();
        const queue = [...startSteps.map((step) => step.id)];

        while (queue.length > 0) {
            const current = queue.shift();
            if (!current || reachable.has(current)) continue;
            reachable.add(current);
            const targets = edges.get(current) ?? [];
            targets.forEach((target) => {
                if (ids.has(target) && !reachable.has(target)) {
                    queue.push(target);
                }
            });
        }

        steps.forEach((step) => {
            if (!reachable.has(step.id)) {
                warnings.add(`Step ${shortStepId(step.id)} is unreachable from any start step.`);
            }
        });
    }

    return { errors: [...errors], warnings: [...warnings] };
};

export default function WorkflowsPage() {
    const { workflows, addWorkflow, updateWorkflow, removeWorkflow } = useAppStore();
    const [isCreating, setIsCreating] = useState(false);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");

    const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null);
    const [editingStep, setEditingStep] = useState<Partial<WorkflowStep> | null>(null);
    const [stepValidationErrors, setStepValidationErrors] = useState<string[]>([]);
    const [stepValidationWarnings, setStepValidationWarnings] = useState<string[]>([]);

    const editingWorkflow = useMemo(
        () => workflows.find((workflow) => workflow.id === editingWorkflowId),
        [editingWorkflowId, workflows]
    );
    const availableNextSteps = useMemo(() => {
        if (!editingWorkflow) return [];
        return editingWorkflow.steps.filter((step) => step.id !== editingStep?.id);
    }, [editingStep?.id, editingWorkflow]);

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

        const steps = [...workflow.steps];
        const existingIndex = steps.findIndex((s) => s.id === editingStep.id);

        if (existingIndex >= 0) {
            steps[existingIndex] = editingStep as WorkflowStep;
        } else {
            steps.push(editingStep as WorkflowStep);
        }

        const validation = validateWorkflowSteps(steps);
        setStepValidationErrors(validation.errors);
        setStepValidationWarnings(validation.warnings);
        if (validation.errors.length > 0) {
            return;
        }

        updateWorkflow(editingWorkflowId, {
            steps,
            updatedAt: new Date().toISOString(),
        });
        setEditingStep(null);
        setStepValidationErrors([]);
        setStepValidationWarnings([]);
    };

    const handleRemoveStep = (workflowId: string, stepId: string) => {
        const workflow = workflows.find((w) => w.id === workflowId);
        if (!workflow) return;

        updateWorkflow(workflowId, {
            steps: workflow.steps.filter((s) => s.id !== stepId),
            updatedAt: new Date().toISOString(),
        });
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
                    {workflows.map((workflow) => (
                        <Card key={workflow.id} className="group hover:border-indigo-500/30 transition-all overflow-hidden">
                            <CardContent className="p-0">
                                <div className="p-5 flex items-start justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                                            <GitBranch className="h-5 w-5 text-white" />
                                        </div>
                                        <div>
                                            <h3 className="font-medium">{workflow.name}</h3>
                                            <p className="text-sm text-white/50">
                                                {workflow.steps.length} steps
                                            </p>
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
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setEditingWorkflowId(editingWorkflowId === workflow.id ? null : workflow.id)}
                                        >
                                            {editingWorkflowId === workflow.id ? (
                                                <ChevronUp className="h-4 w-4" />
                                            ) : (
                                                <ChevronDown className="h-4 w-4" />
                                            )}
                                            {editingWorkflowId === workflow.id ? "Close" : "Edit Steps"}
                                        </Button>
                                        <Button size="sm">
                                            <Play className="h-4 w-4" />
                                            Run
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

                                        {(() => {
                                            const validation = validateWorkflowSteps(workflow.steps);
                                            if (validation.errors.length === 0 && validation.warnings.length === 0) {
                                                return null;
                                            }
                                            return (
                                                <div className="mt-4 space-y-3 text-sm">
                                                    {validation.errors.length > 0 && (
                                                        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-100">
                                                            <p className="font-semibold">Errors</p>
                                                            <ul className="mt-2 list-disc pl-5 space-y-1">
                                                                {validation.errors.map((error) => (
                                                                    <li key={error}>{error}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}
                                                    {validation.warnings.length > 0 && (
                                                        <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-amber-100">
                                                            <p className="font-semibold">Warnings</p>
                                                            <ul className="mt-2 list-disc pl-5 space-y-1">
                                                                {validation.warnings.map((warning) => (
                                                                    <li key={warning}>{warning}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    ))}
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
                    setStepValidationErrors([]);
                    setStepValidationWarnings([]);
                }}
                title={editingStep && (editingStep.id ? "Edit Step" : "Add Step") || ""}
            >
                <div className="space-y-4">
                    {stepValidationErrors.length > 0 && (
                        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">
                            <p className="font-semibold">Cannot save this step</p>
                            <ul className="mt-2 list-disc pl-5 space-y-1">
                                {stepValidationErrors.map((error) => (
                                    <li key={error}>{error}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {stepValidationWarnings.length > 0 && stepValidationErrors.length === 0 && (
                        <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                            <p className="font-semibold">Warnings</p>
                            <ul className="mt-2 list-disc pl-5 space-y-1">
                                {stepValidationWarnings.map((warning) => (
                                    <li key={warning}>{warning}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-white/80">Step Type</label>
                        <select
                            value={editingStep?.type}
                            onChange={(e) => {
                                setStepValidationErrors([]);
                                setStepValidationWarnings([]);
                                setEditingStep((s) => ({
                                    ...s,
                                    type: e.target.value as WorkflowStep["type"],
                                    nextStepId:
                                        e.target.value === "condition" ? undefined : s?.nextStepId,
                                    conditionTrueStepId:
                                        e.target.value === "condition" ? s?.conditionTrueStepId : undefined,
                                    conditionFalseStepId:
                                        e.target.value === "condition" ? s?.conditionFalseStepId : undefined,
                                }));
                            }}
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
                                onChange={(e) => {
                                    setStepValidationErrors([]);
                                    setStepValidationWarnings([]);
                                    setEditingStep((s) => ({
                                        ...s,
                                        config: { ...s?.config, prompt: e.target.value },
                                    }));
                                }}
                            />
                        </div>
                    )}

                    {editingStep?.type === "delay" && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Delay (seconds)</label>
                            <Input
                                type="number"
                                value={(editingStep?.config?.delay as number) || 0}
                                onChange={(e) => {
                                    setStepValidationErrors([]);
                                    setStepValidationWarnings([]);
                                    setEditingStep((s) => ({
                                        ...s,
                                        config: { ...s?.config, delay: parseInt(e.target.value) },
                                    }));
                                }}
                            />
                        </div>
                    )}

                    {editingStep?.type !== "condition" && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Next Step</label>
                            <select
                                value={editingStep?.nextStepId ?? ""}
                                onChange={(e) => {
                                    setStepValidationErrors([]);
                                    setStepValidationWarnings([]);
                                    setEditingStep((s) => ({
                                        ...s,
                                        nextStepId: e.target.value || undefined,
                                    }));
                                }}
                                className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                            >
                                <option value="">End workflow</option>
                                {availableNextSteps.map((step) => (
                                    <option key={step.id} value={step.id}>
                                        {step.type} ({shortStepId(step.id)})
                                    </option>
                                ))}
                            </select>
                            <p className="text-xs text-white/40">Leave empty to end the workflow.</p>
                        </div>
                    )}

                    {editingStep?.type === "condition" && (
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-white/80">True Branch</label>
                                <select
                                    value={editingStep?.conditionTrueStepId ?? ""}
                                    onChange={(e) => {
                                        setStepValidationErrors([]);
                                        setStepValidationWarnings([]);
                                        setEditingStep((s) => ({
                                            ...s,
                                            conditionTrueStepId: e.target.value || undefined,
                                        }));
                                    }}
                                    className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                                >
                                    <option value="">Select a step...</option>
                                    {availableNextSteps.map((step) => (
                                        <option key={step.id} value={step.id}>
                                            {step.type} ({shortStepId(step.id)})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-white/80">False Branch</label>
                                <select
                                    value={editingStep?.conditionFalseStepId ?? ""}
                                    onChange={(e) => {
                                        setStepValidationErrors([]);
                                        setStepValidationWarnings([]);
                                        setEditingStep((s) => ({
                                            ...s,
                                            conditionFalseStepId: e.target.value || undefined,
                                        }));
                                    }}
                                    className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                                >
                                    <option value="">Select a step...</option>
                                    {availableNextSteps.map((step) => (
                                        <option key={step.id} value={step.id}>
                                            {step.type} ({shortStepId(step.id)})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <p className="text-xs text-white/40">
                                Set both branches to keep the workflow deterministic.
                            </p>
                        </div>
                    )}

                    <div className="flex gap-2 justify-end pt-4">
                        <Button variant="outline" onClick={() => setEditingStep(null)}>
                            Cancel
                        </Button>
                        <Button onClick={handleSaveStep}>Save Step</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
