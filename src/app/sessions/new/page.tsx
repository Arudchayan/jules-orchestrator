"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ArrowLeft, Play, Layers, Sparkles } from "lucide-react";
import Link from "next/link";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
    Button,
    Input,
    Textarea,
    Spinner,
} from "@/components/ui";
import { getJulesClient, getSessionId, getSourceId } from "@/lib/jules-api";
import { useAppStore } from "@/lib/store";

export default function NewSessionPage() {
    const router = useRouter();
    const queryClient = useQueryClient();
    const client = getJulesClient();
    const { templates } = useAppStore();

    const [prompt, setPrompt] = useState("");
    const [title, setTitle] = useState("");
    const [selectedSource, setSelectedSource] = useState<string>("");
    const [branch, setBranch] = useState("main");
    const [branchMode, setBranchMode] = useState<"existing" | "new">("existing");
    const [newBranchName, setNewBranchName] = useState("");
    const [sourceFilter, setSourceFilter] = useState("");
    const [requireApproval, setRequireApproval] = useState(true);
    const [autoCreatePR, setAutoCreatePR] = useState(true);
    const [showErrors, setShowErrors] = useState(false);
    const titleCountId = "session-title-count";
    const promptCountId = "session-prompt-count";
    const sourceFilterCountId = "session-source-filter-count";

    const sourcesQuery = useInfiniteQuery({
        queryKey: ["sources", sourceFilter],
        queryFn: ({ pageParam }) =>
            client?.listSources(20, sourceFilter, pageParam) ||
            Promise.resolve({ sources: [] }),
        getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
        enabled: !!client,
        initialPageParam: undefined as string | undefined,
    });

    const sources = sourcesQuery.data?.pages.flatMap((page) => page.sources || []) ?? [];
    const sourcesLoading = sourcesQuery.isLoading;
    const sourcesFetching = sourcesQuery.isFetching && !sourcesQuery.isFetchingNextPage;
    const selectedSourceObj = sources.find((s) => s.name === selectedSource);
    const selectedSourceId = selectedSourceObj ? getSourceId(selectedSourceObj) : "";

    const { data: sourceDetails, isLoading: sourceLoading } = useQuery({
        queryKey: ["source", selectedSourceId],
        queryFn: () => client?.getSource(selectedSourceId) ?? Promise.resolve(null),
        enabled: !!client && !!selectedSourceId,
    });

    const selectedBranches = selectedSourceObj?.githubRepo?.branches ?? [];
    const defaultBranch =
        sourceDetails?.githubRepo?.defaultBranch?.displayName ??
        selectedSourceObj?.githubRepo?.defaultBranch?.displayName;
    const branchOptions = sourceDetails?.githubRepo?.branches ?? selectedBranches;
    const branchCount = branchOptions.length;
    const showBranchDisclosure = branchCount > 8;
    const defaultBranchName = defaultBranch ?? "";
    const existingBranchNames = branchOptions.map((item) => item.displayName);

    const trimmedPrompt = prompt.trim();
    const trimmedTitle = title.trim();
    const trimmedNewBranch = newBranchName.trim();

    const getBranchValidation = () => {
        if (branchMode === "existing") {
            return branch || defaultBranchName;
        }
        return trimmedNewBranch;
    };
    const branchValidation = getBranchValidation();

    const validateBranchName = (value: string) => {
        if (!value) return "Enter a branch name.";
        if (value.length > 64) return "Branch names must be 64 characters or fewer.";
        if (value.startsWith("/") || value.endsWith("/")) {
            return "Branch names cannot start or end with a slash.";
        }
        if (value.includes("..")) return "Branch names cannot include consecutive dots.";
        if (/[~^:\s?*\[\]\\]/.test(value)) {
            return "Branch names cannot include spaces or ~ ^ : ? * [ ] \\ characters.";
        }
        return "";
    };

    const getValidationErrors = () => {
        const errors: Record<string, string> = {};
        if (!trimmedTitle && title.length > 0) {
            errors.title = "Title cannot be only whitespace.";
        } else if (trimmedTitle.length > 80) {
            errors.title = "Title must be 80 characters or fewer.";
        }
        if (!trimmedPrompt) {
            errors.prompt = "Prompt is required.";
        }
        if (!selectedSource) {
            errors.source = "Repository is required.";
        }
        if (branchMode === "existing") {
            if (!branchValidation) {
                errors.branch = "Select a branch.";
            }
        } else {
            const branchError = validateBranchName(trimmedNewBranch);
            if (branchError) {
                errors.branch = branchError;
            } else if (
                existingBranchNames.some(
                    (existing) => existing.toLowerCase() === trimmedNewBranch.toLowerCase()
                )
            ) {
                errors.branch = "Branch name already exists. Choose a new name.";
            }
        }
        if (
            autoCreatePR &&
            branchMode === "existing" &&
            defaultBranchName &&
            branchValidation === defaultBranchName
        ) {
            errors.autoCreatePR =
                "Auto-create PR requires working on a non-default branch.";
        }
        return errors;
    };
    const validationErrors = getValidationErrors();

    const isFormValid = Object.keys(validationErrors).length === 0;

    const createMutation = useMutation({
        mutationFn: async () => {
            if (!client || !selectedSource || !trimmedPrompt || !branchValidation) return;
            return client.createSession({
                prompt: trimmedPrompt,
                title: trimmedTitle || undefined,
                sourceContext: {
                    source: selectedSource,
                    githubRepoContext: { startingBranch: branchValidation },
                },
                requirePlanApproval: requireApproval,
                automationMode: autoCreatePR ? "AUTO_CREATE_PR" : undefined,
            });
        },
        onSuccess: (session) => {
            queryClient.invalidateQueries({ queryKey: ["sessions"] });
            if (session) {
                router.push(`/sessions/${getSessionId(session)}`);
            }
        },
    });

    return (
        <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Link href="/sessions">
                    <Button variant="ghost" size="icon" aria-label="Back to sessions">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                </Link>
                <div>
                    <h1 className="text-3xl font-bold">New Session</h1>
                    <p className="text-white/50 mt-1">Create a new coding task for Jules</p>
                </div>
            </div>

            {/* Form */}
            <Card>
                <CardHeader>
                    <CardTitle>Task Details</CardTitle>
                    <CardDescription>Describe what you want Jules to do</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* Title */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-white/80">
                            Title (Optional)
                        </label>
                        <Input
                            placeholder="e.g., Add unit tests for auth module"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            aria-describedby={titleCountId}
                            error={showErrors && !!validationErrors.title}
                        />
                        <p id={titleCountId} className="text-xs text-white/40 text-right">
                            {title.length} characters
                        </p>
                    </div>

                    {/* Prompt */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-white/80">
                            Prompt <span className="text-red-400">*</span>
                        </label>
                        <Textarea
                            placeholder="Describe the task in detail. Be specific about what you want Jules to accomplish..."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            onBlur={() => setShowErrors(true)}
                            className="min-h-[150px]"
                            aria-describedby={promptCountId}
                            error={showErrors && !!validationErrors.prompt}
                        />
                        <p id={promptCountId} className="text-xs text-white/40 text-right">
                            {prompt.length} characters
                        </p>
                    </div>

                    {/* Quick Start Templates */}
                    {templates.length > 0 && (
                        <div className="space-y-3">
                            <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-amber-400" />
                                Quick Start Templates
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {templates.map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => {
                                            setPrompt(t.prompt);
                                            if (!title) setTitle(t.name);
                                        }}
                                        className="text-left p-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-indigo-500/50 hover:shadow-lg hover:shadow-indigo-500/10 transition-all group"
                                    >
                                        <h3 className="text-sm font-semibold text-white group-hover:text-indigo-300 transition-colors">
                                            {t.name}
                                        </h3>
                                        <p className="text-xs text-white/50 mt-1 line-clamp-2">
                                            {t.prompt}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Source Selection */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-white/80">
                            Repository <span className="text-red-400">*</span>
                        </label>
                        <Input
                            placeholder="Search repositories..."
                            value={sourceFilter}
                            onChange={(e) => setSourceFilter(e.target.value)}
                            aria-describedby={sourceFilterCountId}
                            error={showErrors && !!validationErrors.source}
                        />
                        <p id={sourceFilterCountId} className="text-xs text-white/40 text-right">
                            {sourceFilter.length} characters
                        </p>
                        {sourcesLoading ? (
                            <div className="flex items-center gap-2 text-white/50">
                                <Spinner className="h-4 w-4" />
                                {sourcesFetching ? "Searching repositories..." : "Loading repositories..."}
                            </div>
                        ) : sources.length > 0 ? (
                            <div className="grid grid-cols-1 gap-2 max-h-[200px] overflow-y-auto">
                                {sources.map((source) => (
                                    <button
                                        key={source.name}
                                        type="button"
                                        onClick={() => {
                                            setSelectedSource(source.name);
                                            setBranch(source.githubRepo?.defaultBranch?.displayName || "main");
                                            setBranchMode("existing");
                                            setNewBranchName("");
                                            setShowErrors(true);
                                        }}
                                        title={`Source: ${source.id || source.name}`}
                                        className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-all ${selectedSource === source.name
                                            ? "border-indigo-500 bg-indigo-500/10"
                                            : "border-white/10 bg-white/5 hover:bg-white/10"
                                            }`}
                                    >
                                        <Layers className="h-5 w-5 text-white/50" />
                                        <div className="flex-1 truncate">
                                            <div className="font-medium text-white">{source.name}</div>
                                            {source.githubRepo?.owner && (
                                                <div className="text-xs text-white/50">{source.githubRepo.owner}</div>
                                            )}
                                        </div>
                                    </button>
                                ))}
                                {(sourcesQuery.hasNextPage || sourcesQuery.isFetchingNextPage) && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="w-full mt-2 text-white/50"
                                        onClick={() => sourcesQuery.fetchNextPage()}
                                        disabled={sourcesQuery.isFetchingNextPage}
                                    >
                                        {sourcesQuery.isFetchingNextPage ? "Loading more..." : "Load more repositories"}
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3 rounded-lg border border-dashed border-white/10 bg-white/5 p-4">
                                <div>
                                    <p className="text-white/70 text-sm font-medium">
                                        {sourceFilter
                                            ? "No repositories match your search."
                                            : "No repositories connected yet."}
                                    </p>
                                    <p className="text-white/50 text-sm">
                                        {sourceFilter
                                            ? "Try a different search term or clear the filter."
                                            : "Connect a repo in Jules settings to start a session."}
                                    </p>
                                </div>
                                {sourceFilter ? (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setSourceFilter("")}
                                    >
                                        Clear search
                                    </Button>
                                ) : (
                                    <Link href="/settings" className="inline-flex">
                                        <Button variant="outline" size="sm">
                                            Go to Settings
                                        </Button>
                                    </Link>
                                )}
                            </div>
                        )}
                        {showErrors && validationErrors.source && (
                            <p className="text-xs text-rose-300">{validationErrors.source}</p>
                        )}
                    </div>

                    {/* Source Details */}
                    {selectedSourceObj && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-white/80">Repository Details</p>
                                    <p className="text-xs text-white/40">
                                        {sourceLoading ? "Loading repository data..." : "Fetched from Jules"}
                                    </p>
                                </div>
                                <Link
                                    href={`/sources/${selectedSourceId}`}
                                    className="text-xs text-indigo-300 hover:text-indigo-200"
                                >
                                    View full details
                                </Link>
                            </div>
                            <div className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-4 text-sm text-white/80">
                                <div className="flex items-center justify-between">
                                    <span className="text-white/60">Owner</span>
                                    <span className="font-medium">
                                        {sourceDetails?.githubRepo?.owner || selectedSourceObj.githubRepo?.owner || "Unknown"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-white/60">Default branch</span>
                                    <span className="font-medium">{defaultBranch}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-white/60">Visibility</span>
                                    <span className="font-medium">
                                        {(sourceDetails?.githubRepo?.isPrivate ??
                                            selectedSourceObj.githubRepo?.isPrivate)
                                            ? "Private"
                                            : "Public"}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2 text-xs">
                                    {branchOptions.length > 0 ? (
                                        branchOptions.map((b) => (
                                            <span
                                                key={b.displayName}
                                                className="rounded-full border border-white/20 px-2 py-1 text-white/70"
                                            >
                                                {b.displayName}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-white/40">No branches available</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Branching */}
                    {selectedSourceObj && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Branching</label>
                            <p className="text-xs text-white/40">
                                Choose an existing branch or create a new one for this session.
                            </p>
                            <div className="inline-flex rounded-lg border border-white/10 bg-white/5 p-1">
                                <button
                                    type="button"
                                    onClick={() => setBranchMode("existing")}
                                    className={`px-3 py-1.5 text-sm rounded-md transition ${branchMode === "existing"
                                        ? "bg-indigo-500/30 text-white"
                                        : "text-white/60 hover:text-white"
                                        }`}
                                >
                                    Existing branch
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setBranchMode("new")}
                                    className={`px-3 py-1.5 text-sm rounded-md transition ${branchMode === "new"
                                        ? "bg-indigo-500/30 text-white"
                                        : "text-white/60 hover:text-white"
                                        }`}
                                >
                                    New branch
                                </button>
                            </div>
                            {branchMode === "existing" ? (
                                <>
                                    {(defaultBranch || branchCount > 0) && (
                                        <p className="text-xs text-white/40">
                                            {defaultBranch
                                                ? `Default: ${defaultBranch}`
                                                : "Default branch unavailable"}
                                            {branchCount > 0 ? ` • ${branchCount} branches` : ""}
                                        </p>
                                    )}
                                    {showBranchDisclosure ? (
                                        <details className="rounded-lg border border-white/10 bg-white/5">
                                            <summary className="cursor-pointer select-none px-4 py-2 text-sm text-white/70">
                                                View branches
                                            </summary>
                                            <div className="p-3 pt-2">
                                                <select
                                                    value={branch}
                                                    onChange={(e) => setBranch(e.target.value)}
                                                    className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                                                >
                                                    {branchOptions.map((b) => (
                                                        <option key={b.displayName} value={b.displayName}>
                                                            {b.displayName}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </details>
                                    ) : (
                                        <select
                                            value={branch}
                                            onChange={(e) => setBranch(e.target.value)}
                                            className="w-full h-10 rounded-lg border border-white/10 bg-white/5 px-4 text-white"
                                        >
                                            {branchOptions.map((b) => (
                                                <option key={b.displayName} value={b.displayName}>
                                                    {b.displayName}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </>
                            ) : (
                                <div className="space-y-2">
                                    <Input
                                        placeholder="e.g., jules/new-feature"
                                        value={newBranchName}
                                        onChange={(e) => setNewBranchName(e.target.value)}
                                        onBlur={() => setShowErrors(true)}
                                        error={showErrors && !!validationErrors.branch}
                                    />
                                    <p className="text-xs text-white/40">
                                        New branches are created from the default branch.
                                    </p>
                                </div>
                            )}
                            {showErrors && validationErrors.branch && (
                                <p className="text-xs text-rose-300">{validationErrors.branch}</p>
                            )}
                        </div>
                    )}

                    {/* Workflow Configuration */}
                    <div className="space-y-3">
                        <p className="text-sm font-medium text-white/80">Workflow Settings</p>
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={requireApproval}
                                onChange={(e) => setRequireApproval(e.target.checked)}
                                className="h-4 w-4 rounded border-white/30 bg-white/5"
                            />
                            <span className="text-sm">Require plan approval before execution</span>
                        </label>
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={autoCreatePR}
                                onChange={(e) => setAutoCreatePR(e.target.checked)}
                                className="h-4 w-4 rounded border-white/30 bg-white/5"
                            />
                            <span className="text-sm">Automatically create pull request</span>
                        </label>
                        {showErrors && validationErrors.autoCreatePR && (
                            <p className="text-xs text-rose-300">{validationErrors.autoCreatePR}</p>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Submit */}
            <div className="flex justify-end gap-3">
                <Link href="/sessions">
                    <Button variant="outline">Cancel</Button>
                </Link>
                <Button
                    onClick={() => {
                        setShowErrors(true);
                        if (!isFormValid) return;
                        createMutation.mutate();
                    }}
                    disabled={createMutation.isPending || (showErrors && !isFormValid)}
                    size="lg"
                >
                    {createMutation.isPending ? (
                        <>
                            <Spinner className="h-4 w-4" />
                            Creating...
                        </>
                    ) : (
                        <>
                            <Play className="h-5 w-5" />
                            Start Session
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
