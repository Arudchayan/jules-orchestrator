"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { GitBranch, Lock, Unlock, Search, ExternalLink, RefreshCw } from "lucide-react";
import {
    Card,
    CardContent,
    Button,
    Input,
    Badge,
    Spinner,
} from "@/components/ui";
import { getJulesClient, getSourceId, type Source } from "@/lib/jules-api";

export default function SourcesPage() {
    const client = getJulesClient();
    const [search, setSearch] = useState("");

    const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
        queryKey: ["sources"],
        queryFn: () => client?.listSources(100) || Promise.resolve({ sources: [] }),
        enabled: !!client,
    });

    const sources = data?.sources || [];

    const filteredSources = sources.filter((source) => {
        if (!search) return true;
        const searchLower = search.toLowerCase();
        const repoName = `${source.githubRepo?.owner}/${source.githubRepo?.repo}`.toLowerCase();
        return repoName.includes(searchLower) || source.name.toLowerCase().includes(searchLower);
    });

    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const isApiKeyError =
        typeof errorMessage === "string" &&
        /Jules API Error: (401|403)|unauthorized|forbidden|api key/i.test(errorMessage);

    if (!client) {
        return (
            <div className="space-y-6 animate-fade-in">
                <div>
                    <h1 className="text-3xl font-bold">Sources</h1>
                    <p className="text-white/50 mt-1">Connected repositories</p>
                </div>
                <Card>
                    <CardContent className="py-16 text-center">
                        <p className="text-white/50 mb-4">Configure your API key to view sources</p>
                        <Link href="/settings">
                            <Button>Go to Settings</Button>
                        </Link>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Sources</h1>
                    <p className="text-white/50 mt-1">
                        Connected repositories ({sources.length})
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        onClick={() => refetch()}
                        disabled={isFetching}
                    >
                        <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                        Refresh
                    </Button>
                    <a
                        href="https://jules.google.com/settings"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <Button>
                            <ExternalLink className="h-4 w-4" />
                            Manage in Jules
                        </Button>
                    </a>
                </div>
            </div>

            {/* Search */}
            <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                <Input
                    placeholder="Search repositories..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10"
                />
            </div>

            {/* Error State */}
            {isError && (
                <Card className="border-rose-500/30 bg-rose-500/10">
                    <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="font-medium text-rose-200">Unable to load sources</p>
                            <p className="text-sm text-white/70">
                                {isApiKeyError
                                    ? "Your API key was rejected. Update it in settings."
                                    : "Something went wrong. Please try again."}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            {isApiKeyError && (
                                <Link href="/settings">
                                    <Button variant="outline" size="sm">Update API Key</Button>
                                </Link>
                            )}
                            <Button size="sm" onClick={() => refetch()}>Retry</Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Loading State */}
            {isLoading ? (
                <div className="flex justify-center py-12">
                    <Spinner className="h-8 w-8" />
                </div>
            ) : filteredSources.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredSources.map((source) => (
                        <SourceCard key={source.name} source={source} />
                    ))}
                </div>
            ) : sources.length > 0 ? (
                <Card>
                    <CardContent className="py-12 text-center">
                        <p className="text-white/50">No repositories match your search</p>
                    </CardContent>
                </Card>
            ) : (
                <Card>
                    <CardContent className="py-16 text-center">
                        <GitBranch className="h-12 w-12 text-white/20 mx-auto mb-4" />
                        <p className="text-white/50 mb-2">No repositories connected</p>
                        <p className="text-sm text-white/30 max-w-md mx-auto mb-6">
                            Connect your GitHub repositories in Jules to start creating sessions.
                        </p>
                        <a
                            href="https://jules.google.com/settings"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <Button>
                                <ExternalLink className="h-4 w-4" />
                                Connect Repository
                            </Button>
                        </a>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}

function SourceCard({ source }: { source: Source }) {
    const sourceId = getSourceId(source);
    const isPrivate = source.githubRepo?.isPrivate;
    const defaultBranch = source.githubRepo?.defaultBranch?.displayName;
    const branchCount = source.githubRepo?.branches?.length ?? 0;

    return (
        <Link href={`/sources/${sourceId}`}>
            <Card className="h-full transition-all duration-200 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/10 cursor-pointer group">
                <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                                <GitBranch className="h-5 w-5 text-white" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-medium text-white truncate group-hover:text-indigo-300 transition-colors">
                                    {source.githubRepo?.repo || source.name}
                                </h3>
                                <p className="text-sm text-white/50 truncate">
                                    {source.githubRepo?.owner || "Unknown owner"}
                                </p>
                            </div>
                        </div>
                        {isPrivate ? (
                            <Lock className="h-4 w-4 text-amber-400 flex-shrink-0" />
                        ) : (
                            <Unlock className="h-4 w-4 text-white/40 flex-shrink-0" />
                        )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={isPrivate ? "warning" : "secondary"}>
                            {isPrivate ? "Private" : "Public"}
                        </Badge>
                        {defaultBranch && (
                            <Badge variant="default">{defaultBranch}</Badge>
                        )}
                        {branchCount > 0 && (
                            <span className="text-xs text-white/40">
                                {branchCount} branches
                            </span>
                        )}
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}
