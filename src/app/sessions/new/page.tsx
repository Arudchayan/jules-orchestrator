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
    const [sourceFilter, setSourceFilter] = useState("");
    const [requireApproval, setRequireApproval] = useState(true);
    const [autoCreatePR, setAutoCreatePR] = useState(true);

    const sourcesQuery = useInfiniteQuery({
        queryKey: ["sources", sourceFilter],
        queryFn: ({ pageParam }) =>
            client?.listSources(20, sourceFilter, pageParam) ||
            Promise.resolve({ sources: [] }),
        getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
        enabled: !!client,
        initialPageParam: undefined,
    });

    const sources = sourcesQuery.data?.pages.flatMap((page) => page.sources || []) ?? [];
    const sourcesLoading = sourcesQuery.isLoading;
    const sourcesFetching = sourcesQuery.isFetching && !sourcesQuery.isFetchingNextPage;
    const sourcesEmpty = !sourcesLoading && sources.length === 0;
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

    const createMutation = useMutation({
        mutationFn: async () => {
            if (!client || !selectedSource || !prompt) return;
            return client.createSession({
                prompt,
                title: title || undefined,
                sourceContext: {
                    source: selectedSource,
                    githubRepoContext: { startingBranch: branch },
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
                    <Button variant="ghost" size="icon">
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
                        />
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
                            className="min-h-[150px]"
                        />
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
                            aria-label="Search repositories"
                        />
                        {sourcesLoading || sourcesFetching ? (
                            <div className="flex items-center gap-2 text-white/50">
                                <Spinner className="h-4 w-4" />
                                {sourcesFetching ? "Searching repositories..." : "Loading repositories..."}
                            </div>
                        ) : sources.length > 0 ? (
                            <div className="space-y-2">
                                <p className="text-xs text-white/40">
                                    Showing {sources.length} repository{sources.length === 1 ? "" : "ies"}
                                </p>
                                <div className="grid grid-cols-1 gap-2 max-h-[200px] overflow-y-auto">
                                    {sources.map((source) => (
                                        <button
                                            key={source.name}
                                            type="button"
                                            onClick={() => {
                                                setSelectedSource(source.name);
                                                setBranch(source.githubRepo?.defaultBranch?.displayName || "main");
                                            }}
                                            title={`Source: ${source.id || source.name}`}
                                            className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-all ${selectedSource === source.name
                                                ? "border-indigo-500 bg-indigo-500/10"
                                                : "border-white/10 bg-white/5 hover:bg-white/10"
                                                }`}
                                        >
                                            <Layers className="h-5 w-5 text-white/50" />
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium truncate">
                                                    {source.githubRepo?.owner}/{source.githubRepo?.repo}
                                                </p>
                                                <p className="text-xs text-white/40">
                                                    {source.githubRepo?.isPrivate ? "Private" : "Public"}
                                                    {source.githubRepo?.defaultBranch?.displayName ? (
                                                        <span>
                                                            {" "}
                                                            • Default: {source.githubRepo.defaultBranch.displayName}
                                                        </span>
                                                    ) : null}
                                                    {source.githubRepo?.branches?.length ? (
                                                        <span> • {source.githubRepo.branches.length} branches</span>
                                                    ) : null}
                                                </p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                                {sourcesQuery.hasNextPage && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => sourcesQuery.fetchNextPage()}
                                        disabled={sourcesQuery.isFetchingNextPage}
                                        className="w-full"
                                    >
                                        {sourcesQuery.isFetchingNextPage ? "Loading more..." : "Load more repositories"}
                                    </Button>
                                )}
                            </div>
                        ) : sourcesEmpty ? (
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
                        ) : null}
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

                    {/* Branch */}
                    {selectedSourceObj && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-white/80">Branch</label>
                            {(defaultBranch || branchCount > 0) && (
                                <p className="text-xs text-white/40">
                                    {defaultBranch ? `Default: ${defaultBranch}` : "Default branch unavailable"}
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
                        </div>
                    )}

                    {/* Options */}
                    <div className="space-y-3">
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
                    </div>
                </CardContent>
            </Card>

            {/* Submit */}
            <div className="flex justify-end gap-3">
                <Link href="/sessions">
                    <Button variant="outline">Cancel</Button>
                </Link>
                <Button
                    onClick={() => createMutation.mutate()}
                    disabled={!prompt || !selectedSource || createMutation.isPending}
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
