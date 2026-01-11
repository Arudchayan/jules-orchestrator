"use client";

import { type Activity } from "@/lib/jules-api";
import { Badge } from "@/components/ui";

export function ActivityDetail({ activity }: { activity: Activity }) {
    if (!activity) return null;

    return (
        <div className="space-y-6 animate-in fade-in zoom-in-95 duration-200 py-2">
            <div>
                <div className="flex items-center gap-2 mb-2">
                    <Badge variant={
                        activity.originator === "user" ? "default" :
                            activity.originator === "agent" ? "success" :
                                "secondary"
                    }>
                        {activity.originator.toUpperCase()}
                    </Badge>
                    <span className="text-[10px] uppercase tracking-wider text-white/40">
                        {new Date(activity.createTime).toLocaleString()}
                    </span>
                </div>
                <p className="text-white/80 whitespace-pre-wrap leading-relaxed">{activity.description}</p>
            </div>

            {activity.planGenerated && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-3">
                    <p className="text-sm font-semibold text-white/50 uppercase tracking-tight">Full Plan</p>
                    <ol className="list-decimal list-inside space-y-3 text-sm text-white/80">
                        {activity.planGenerated.plan.steps.map((step) => (
                            <li key={step.id} className="pl-2">
                                <span className="font-bold text-white">{step.title}</span>
                                <p className="mt-1 text-white/50 text-xs pl-4 border-l border-white/10 ml-2">{step.description}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            {activity.planApproved && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-100/80 shadow-sm">
                    <p className="font-semibold text-emerald-400">Plan Approved</p>
                    <p className="mt-1 font-mono text-xs">ID: {activity.planApproved.planId}</p>
                </div>
            )}

            {activity.userMessaged && (
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-sm text-white/90">
                    <p className="font-semibold text-indigo-300 mb-2">User Message</p>
                    <p className="whitespace-pre-wrap leading-relaxed">{activity.userMessaged.userMessage}</p>
                </div>
            )}

            {activity.agentMessaged && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-white/90">
                    <p className="font-semibold text-emerald-300 mb-2">Agent Message</p>
                    <p className="whitespace-pre-wrap leading-relaxed">{activity.agentMessaged.agentMessage}</p>
                </div>
            )}

            {activity.progressUpdated && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
                    <p className="font-semibold text-white/50 mb-1">Progress Update</p>
                    <p className="text-white font-medium">{activity.progressUpdated.title}</p>
                    {activity.progressUpdated.description && (
                        <p className="mt-1 text-white/60 text-[11px] leading-relaxed">{activity.progressUpdated.description}</p>
                    )}
                </div>
            )}

            {activity.sessionFailed && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
                    <p className="font-semibold text-red-300">Session Failed</p>
                    <p className="mt-1 leading-relaxed">{activity.sessionFailed.reason}</p>
                </div>
            )}

            {activity.sessionCompleted && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                    <p className="font-semibold text-emerald-400">Session Completed</p>
                    <p className="mt-1 text-emerald-100/60 font-medium">This session completed successfully.</p>
                </div>
            )}

            {/* Artifacts in Detail */}
            {activity.artifacts && activity.artifacts.length > 0 && (
                <div className="space-y-4">
                    <p className="text-sm font-semibold text-white/50 uppercase tracking-tight">Artifacts</p>
                    {activity.artifacts.map((artifact, index) => (
                        <div key={index} className="rounded-xl border border-white/10 bg-white/5 overflow-hidden shadow-lg">
                            {artifact.bashOutput && (
                                <div className="p-4 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-bold text-white/40 uppercase tracking-wider">Terminal Command</p>
                                        <Badge variant={artifact.bashOutput.exitCode === 0 ? "success" : "error"}>
                                            EXIT {artifact.bashOutput.exitCode}
                                        </Badge>
                                    </div>
                                    <pre className="p-3 rounded-lg bg-black/60 font-mono text-[11px] text-indigo-300 border border-white/5 overflow-x-auto">
                                        {artifact.bashOutput.command}
                                    </pre>
                                    <p className="text-[11px] font-bold text-white/40 uppercase tracking-wider">Output Stream</p>
                                    <pre className="p-4 rounded-lg bg-black/40 font-mono text-[10px] text-white/50 overflow-x-auto max-h-[400px] custom-scrollbar border border-white/5 leading-tight">
                                        {artifact.bashOutput.output || "No output generated"}
                                    </pre>
                                </div>
                            )}
                            {artifact.changeSet && (
                                <div className="p-4 space-y-4">
                                    <div className="flex flex-col gap-1">
                                        <p className="text-[11px] font-bold text-white/40 uppercase tracking-wider">Source File Path</p>
                                        <p className="text-[11px] font-mono text-indigo-300 break-all bg-white/5 p-2 rounded border border-white/5">{artifact.changeSet.source}</p>
                                    </div>
                                    {artifact.changeSet.gitPatch && (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="p-3 rounded-lg bg-white/5 border border-white/5">
                                                    <p className="text-[9px] text-white/30 uppercase font-bold mb-1">Base Commit</p>
                                                    <p className="text-[10px] font-mono text-white/60 truncate" title={artifact.changeSet.gitPatch.baseCommitId}>{artifact.changeSet.gitPatch.baseCommitId}</p>
                                                </div>
                                                <div className="p-3 rounded-lg bg-white/5 border border-white/5">
                                                    <p className="text-[9px] text-white/30 uppercase font-bold mb-1">Suggested Message</p>
                                                    <p className="text-[10px] text-white/60 truncate" title={artifact.changeSet.gitPatch.suggestedCommitMessage}>{artifact.changeSet.gitPatch.suggestedCommitMessage}</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-col gap-2">
                                                <p className="text-[11px] font-bold text-white/40 uppercase tracking-wider">Unidiff Patch</p>
                                                <pre className="p-4 rounded-lg bg-black/40 font-mono text-[10px] text-white/50 overflow-x-auto max-h-[500px] custom-scrollbar border border-white/5 leading-tight">
                                                    {artifact.changeSet.gitPatch.unidiffPatch}
                                                </pre>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            {artifact.media && (
                                <div className="p-4 flex flex-col items-center gap-4">
                                    <p className="text-[11px] font-bold text-white/40 uppercase self-start">Media Payload ({artifact.media.mimeType})</p>
                                    {artifact.media.mimeType.startsWith("image/") ? (
                                        /* eslint-disable-next-line @next/next/no-img-element */
                                        <img
                                            src={`data:${artifact.media.mimeType};base64,${artifact.media.data}`}
                                            alt="Artifact content"
                                            className="w-full h-auto rounded-lg shadow-2xl border border-white/10"
                                        />
                                    ) : (
                                        <div className="w-full p-12 bg-white/5 rounded-lg flex flex-col items-center justify-center text-white/30 text-xs border border-dashed border-white/10">
                                            <p>Non-image media: {artifact.media.mimeType}</p>
                                            <p className="mt-1 font-mono">{artifact.media.data.length.toLocaleString()} bytes</p>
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
