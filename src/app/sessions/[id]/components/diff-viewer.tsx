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
        <div className={cn("relative group rounded-lg overflow-hidden border border-border/50 bg-secondary", className)}>
            {/* Header / Actions */}
            <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b border-border/25">
                <div className="text-xs font-mono text-muted-foreground/50">git diff</div>
                <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 text-[10px] text-muted-foreground/50 hover:text-foreground/80 transition-colors"
                >
                    {copied ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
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
                                    isAdd && "bg-primary/10 hover:bg-primary/500/20",
                                    isDel && "bg-destructive/10 hover:bg-destructive/10",
                                    isHunk && "bg-primary/10 text-primary"
                                )}>
                                    {/* Line Number Decoration (Optional, keeping simple for now) */}
                                    <td className={cn(
                                        "w-[1%] min-w-[30px] pr-3 select-none text-right opacity-30 border-r border-border/25",
                                        isAdd ? "text-primary" : isDel ? "text-destructive" : "text-muted-foreground/30"
                                    )}>
                                        {idx + 1}
                                    </td>

                                    {/* Content */}
                                    <td className={cn(
                                        "pl-3 whitespace-pre pr-4",
                                        isAdd ? "text-primary" : isDel ? "text-destructive" : "text-muted-foreground",
                                        isHunk && "text-primary"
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
