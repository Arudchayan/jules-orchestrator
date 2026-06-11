"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

const INITIAL_LINE_LIMIT = 500;

interface DiffViewerProps {
    diff: string;
    className?: string;
}

export function DiffViewer({ diff, className }: DiffViewerProps) {
    const [copied, setCopied] = useState(false);
    const [showAllLines, setShowAllLines] = useState(false);

    const lines = useMemo(() => {
        if (!diff) return [];
        return diff.split('\n');
    }, [diff]);

    const visibleLines = showAllLines ? lines : lines.slice(0, INITIAL_LINE_LIMIT);
    const hiddenLineCount = lines.length - visibleLines.length;

    const handleCopy = () => {
        navigator.clipboard.writeText(diff);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className={cn("relative group rounded-lg overflow-hidden border border-border bg-card", className)}>
            {/* Header / Actions */}
            <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b border-border">
                <div className="text-xs font-mono text-muted-foreground">git diff</div>
                <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                >
                    {copied ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "Copy"}
                </button>
            </div>

            {/* Diff Content */}
            <div className="overflow-x-auto max-h-[500px] custom-scrollbar">
                <table className="w-full text-left border-collapse">
                    <tbody>
                        {visibleLines.map((line, idx) => {
                            const isAdd = line.startsWith("+") && !line.startsWith("+++");
                            const isDel = line.startsWith("-") && !line.startsWith("---");
                            const isHunk = line.startsWith("@@");

                            return (
                                <tr key={idx} className={cn(
                                    "font-mono text-xs leading-[1.5]",
                                    isAdd && "bg-primary/10 hover:bg-primary/500/20",
                                    isDel && "bg-destructive/10 hover:bg-destructive/10",
                                    isHunk && "bg-primary/10 text-primary"
                                )}>
                                    {/* Line Number Decoration (Optional, keeping simple for now) */}
                                    <td className={cn(
                                        "w-[1%] min-w-[30px] pr-3 select-none text-right opacity-50 border-r border-border",
                                        isAdd ? "text-emerald-500 dark:text-emerald-400" : isDel ? "text-rose-500 dark:text-rose-400" : "text-muted-foreground"
                                    )}>
                                        {idx + 1}
                                    </td>

                                    {/* Content */}
                                    <td className={cn(
                                        "pl-3 whitespace-pre pr-4",
                                        isAdd ? "text-emerald-700 dark:text-emerald-100" : isDel ? "text-rose-700 dark:text-rose-100" : "text-foreground/80",
                                        isHunk && "text-indigo-600 dark:text-indigo-300"
                                    )}>
                                        {line}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {hiddenLineCount > 0 && (
                    <div className="border-t border-border bg-muted/40 px-3 py-2 text-center">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-xs"
                            onClick={() => setShowAllLines(true)}
                        >
                            Show {hiddenLineCount.toLocaleString()} more lines
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
