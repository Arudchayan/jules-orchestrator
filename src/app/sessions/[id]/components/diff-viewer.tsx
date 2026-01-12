"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { Copy, Check } from "lucide-react";
import { useState } from "react";

interface DiffViewerProps {
    diff: string;
    className?: string;
}

export function DiffViewer({ diff, className }: DiffViewerProps) {
    const [copied, setCopied] = useState(false);

    const lines = useMemo(() => {
        if (!diff) return [];
        return diff.split('\n');
    }, [diff]);

    const handleCopy = () => {
        navigator.clipboard.writeText(diff);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className={cn("relative group rounded-lg overflow-hidden border border-white/10 bg-[#0d1117]", className)}>
            {/* Header / Actions */}
            <div className="flex items-center justify-between px-3 py-2 bg-white/5 border-b border-white/5">
                <div className="text-xs font-mono text-white/40">git diff</div>
                <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 text-[10px] text-white/40 hover:text-white/80 transition-colors"
                >
                    {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "Copy"}
                </button>
            </div>

            {/* Diff Content */}
            <div className="overflow-x-auto max-h-[500px] custom-scrollbar">
                <table className="w-full text-left border-collapse">
                    <tbody>
                        {lines.map((line, idx) => {
                            const isAdd = line.startsWith("+") && !line.startsWith("+++");
                            const isDel = line.startsWith("-") && !line.startsWith("---");
                            const isHunk = line.startsWith("@@");

                            return (
                                <tr key={idx} className={cn(
                                    "font-mono text-[11px] leading-[1.5]",
                                    isAdd && "bg-emerald-500/10 hover:bg-emerald-500/20",
                                    isDel && "bg-rose-500/10 hover:bg-rose-500/20",
                                    isHunk && "bg-indigo-500/20 text-indigo-200"
                                )}>
                                    {/* Line Number Decoration (Optional, keeping simple for now) */}
                                    <td className={cn(
                                        "w-[1%] min-w-[30px] pr-3 select-none text-right opacity-30 border-r border-white/5",
                                        isAdd ? "text-emerald-400" : isDel ? "text-rose-400" : "text-white/20"
                                    )}>
                                        {idx + 1}
                                    </td>

                                    {/* Content */}
                                    <td className={cn(
                                        "pl-3 whitespace-pre pr-4",
                                        isAdd ? "text-emerald-100" : isDel ? "text-rose-100" : "text-white/70",
                                        isHunk && "text-indigo-300"
                                    )}>
                                        {line}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
