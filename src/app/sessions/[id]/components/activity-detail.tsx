"use client";

import { type Activity } from "@/lib/jules-api";
import { Badge } from "@/components/ui/badge";

// Optimization: Shared formatters to prevent parsing locale on render
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric'
})
const numberFormatter = new Intl.NumberFormat()

export function ActivityDetail({ activity }: { activity: Activity }) {
    if (!activity) return null;

    return (
        <div className="space-y-6 animate-in fade-in zoom-in-95 duration-200 py-2">
            <div>
                <div className="flex items-center gap-2 mb-2">
                    <Badge variant={
                        activity.originator === "user" ? "default" :
                            activity.originator === "agent" ? "secondary" :
                                "outline"
                    }>
                        {activity.originator.toUpperCase()}
                    </Badge>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {dateTimeFormatter.format(Date.parse(activity.createTime))}
                    </span>
                </div>
                <p className="text-foreground whitespace-pre-wrap leading-relaxed">{activity.description}</p>
            </div>

            {activity.planGenerated && (
                <div className="rounded-xl border bg-muted/5 p-4 space-y-3">
                    <p className="text-sm font-semibold text-muted-foreground uppercase tracking-tight">Full Plan</p>
                    <ol className="list-decimal list-inside space-y-3 text-sm text-foreground/80">
                        {activity.planGenerated.plan.steps.map((step) => (
                            <li key={step.id} className="pl-2">
                                <span className="font-bold">{step.title}</span>
                                <p className="mt-1 text-muted-foreground text-xs pl-4 border-l ml-2">{step.description}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            {activity.planApproved && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-600 dark:text-emerald-400 shadow-sm">
                    <p className="font-semibold">Plan Approved</p>
                    <p className="mt-1 font-mono text-xs">ID: {activity.planApproved.planId}</p>
                </div>
            )}

            {activity.userMessaged && (
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-foreground">
                    <p className="font-semibold text-primary mb-2">User Message</p>
                    <p className="whitespace-pre-wrap leading-relaxed">{activity.userMessaged.userMessage}</p>
                </div>
            )}

            {activity.agentMessaged && (
                <div className="rounded-xl border border-secondary/20 bg-secondary/5 p-4 text-sm text-foreground">
                    <p className="font-semibold text-secondary-foreground mb-2">Agent Message</p>
                    <p className="whitespace-pre-wrap leading-relaxed">{activity.agentMessaged.agentMessage}</p>
                </div>
            )}

            {activity.progressUpdated && (
                <div className="rounded-xl border p-4 text-sm text-foreground">
                    <p className="font-semibold text-muted-foreground mb-1">Progress Update</p>
                    <p className="font-medium">{activity.progressUpdated.title}</p>
                    {activity.progressUpdated.description && (
                        <p className="mt-1 text-muted-foreground text-[11px] leading-relaxed">{activity.progressUpdated.description}</p>
                    )}
                </div>
            )}

            {activity.sessionFailed && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                    <p className="font-semibold">Session Failed</p>
                    <p className="mt-1 leading-relaxed">{activity.sessionFailed.reason}</p>
                </div>
            )}

            {activity.sessionCompleted && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-600 dark:text-emerald-400">
                    <p className="font-semibold">Session Completed</p>
                    <p className="mt-1 opacity-80 font-medium">This session completed successfully.</p>
                </div>
            )}

            {/* Artifacts in Detail */}
            {activity.artifacts && activity.artifacts.length > 0 && (
                <div className="space-y-4">
                    <p className="text-sm font-semibold text-muted-foreground uppercase tracking-tight">Artifacts</p>
                    {activity.artifacts.map((artifact, index) => (
                        <div key={index} className="rounded-xl border bg-card overflow-hidden shadow-sm">
                            {artifact.bashOutput && (
                                <div className="p-4 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Terminal Command</p>
                                        <Badge variant={artifact.bashOutput.exitCode === 0 ? "secondary" : "destructive"}>
                                            EXIT {artifact.bashOutput.exitCode}
                                        </Badge>
                                    </div>
                                    <pre className="p-3 rounded-lg bg-muted/50 font-mono text-[11px] text-foreground border overflow-x-auto">
                                        {artifact.bashOutput.command}
                                    </pre>
                                    <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Output Stream</p>
                                    <pre className="p-4 rounded-lg bg-black/90 dark:bg-black/40 font-mono text-[10px] text-white/80 overflow-x-auto max-h-[400px] custom-scrollbar border leading-tight">
                                        {artifact.bashOutput.output || "No output generated"}
                                    </pre>
                                </div>
                            )}
                            {artifact.changeSet && (
                                <div className="p-4 space-y-4">
                                    <div className="flex flex-col gap-1">
                                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Source File Path</p>
                                        <p className="text-[11px] font-mono text-primary break-all bg-muted/30 p-2 rounded border">{artifact.changeSet.source}</p>
                                    </div>
                                    {artifact.changeSet.gitPatch && (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="p-3 rounded-lg bg-muted/30 border">
                                                    <p className="text-[9px] text-muted-foreground uppercase font-bold mb-1">Base Commit</p>
                                                    <p className="text-[10px] font-mono text-foreground truncate" title={artifact.changeSet.gitPatch.baseCommitId}>{artifact.changeSet.gitPatch.baseCommitId}</p>
                                                </div>
                                                <div className="p-3 rounded-lg bg-muted/30 border">
                                                    <p className="text-[9px] text-muted-foreground uppercase font-bold mb-1">Suggested Message</p>
                                                    <p className="text-[10px] text-foreground truncate" title={artifact.changeSet.gitPatch.suggestedCommitMessage}>{artifact.changeSet.gitPatch.suggestedCommitMessage}</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-col gap-2">
                                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Unidiff Patch</p>
                                                <pre className="p-4 rounded-lg bg-muted/30 font-mono text-[10px] text-foreground overflow-x-auto max-h-[500px] custom-scrollbar border leading-tight">
                                                    {artifact.changeSet.gitPatch.unidiffPatch}
                                                </pre>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            {artifact.media && (
                                <div className="p-4 flex flex-col items-center gap-4">
                                    <p className="text-[11px] font-bold text-muted-foreground uppercase self-start">Media Payload ({artifact.media.mimeType})</p>
                                    {artifact.media.mimeType.startsWith("image/") ? (
                                        /* eslint-disable-next-line @next/next/no-img-element */
                                        <img
                                            src={`data:${artifact.media.mimeType};base64,${artifact.media.data}`}
                                            alt="Artifact content"
                                            className="w-full h-auto rounded-lg shadow-md border"
                                        />
                                    ) : (
                                        <div className="w-full p-12 bg-muted/10 rounded-lg flex flex-col items-center justify-center text-muted-foreground text-xs border border-dashed">
                                            <p>Non-image media: {artifact.media.mimeType}</p>
                                            <p className="mt-1 font-mono">{numberFormatter.format(artifact.media.data.length)} bytes</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
