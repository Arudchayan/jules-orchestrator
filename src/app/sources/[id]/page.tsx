"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, GitBranch, Lock, Unlock, User, ExternalLink } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Spinner } from "@/components/ui";
import { getJulesClient, getSourceId, type Source } from "@/lib/jules-api";

const privacyLabel = (source?: Source) => {
    if (!source?.githubRepo) return "Unknown";
    return source.githubRepo.isPrivate ? "Private" : "Public";
};

export default function SourceDetailPage() {
    const params = useParams();
    const client = getJulesClient();
    const sourceId = params.id as string;

    const { data: source, isLoading } = useQuery({
        queryKey: ["source", sourceId],
        queryFn: () => client?.getSource(sourceId) ?? Promise.resolve(null),
        enabled: !!client && !!sourceId,
    });

    const displayName = source?.githubRepo
        ? `${source.githubRepo.owner}/${source.githubRepo.repo}`
        : source?.name ?? sourceId;
    const defaultBranch = source?.githubRepo?.defaultBranch?.displayName ?? "Unknown";
    const branches = source?.githubRepo?.branches ?? [];

    if (isLoading) {
        return (
            <div className="flex justify-center py-20">
                <Spinner className="h-8 w-8" />
            </div>
        );
    }

    if (!source) {
        return (
            <Card>
                <CardContent className="py-12 text-center space-y-4">
                    <p className="text-white/50">Source not found</p>
                    <Link href="/sessions/new">
                        <Button variant="outline">Back to new session</Button>
                    </Link>
                </CardContent>
            </Card>
        );
    }

    const privacy = privacyLabel(source);

    return (
        <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
            <div className="flex items-center gap-4">
                <Link href="/sessions/new">
                    <Button variant="ghost" size="icon" aria-label="Back to new session">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                </Link>
                <div className="flex-1">
                    <div className="flex items-center gap-3 flex-wrap">
                        <h1 className="text-3xl font-bold">{displayName}</h1>
                        <Badge variant={privacy === "Private" ? "warning" : "secondary"}>{privacy}</Badge>
                    </div>
                    <p className="text-white/50 mt-1">
                        Source ID: {getSourceId(source)}
                    </p>
                </div>
                {source.githubRepo && (
                    <a
                        href={`https://github.com/${source.githubRepo.owner}/${source.githubRepo.repo}`}
                        target="_blank"
                        rel="noreferrer"
                    >
                        <Button variant="outline" size="sm">
                            <ExternalLink className="h-4 w-4" />
                            GitHub
                        </Button>
                    </a>
                )}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Repository Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm text-white/80">
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2 text-white/60">
                            <User className="h-4 w-4" />
                            <span>Owner</span>
                        </div>
                        <span className="font-medium">{source.githubRepo?.owner ?? "Unknown"}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2 text-white/60">
                            <GitBranch className="h-4 w-4" />
                            <span>Default branch</span>
                        </div>
                        <span className="font-medium">{defaultBranch}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2 text-white/60">
                            {privacy === "Private" ? (
                                <Lock className="h-4 w-4" />
                            ) : (
                                <Unlock className="h-4 w-4" />
                            )}
                            <span>Visibility</span>
                        </div>
                        <span className="font-medium">{privacy}</span>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Branches</CardTitle>
                </CardHeader>
                <CardContent>
                    {branches.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                            {branches.map((branch) => (
                                <Badge key={branch.displayName} variant="secondary">
                                    {branch.displayName}
                                </Badge>
                            ))}
                        </div>
                    ) : (
                        <p className="text-white/50">No branch data available.</p>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
