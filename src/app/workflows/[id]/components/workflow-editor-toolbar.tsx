"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeft, Check, Loader2, Redo, RotateCcw, Undo } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

type Props = {
    title: string;
    onBack: () => void;
    onUndo: () => void;
    onRedo: () => void;
    canUndo: boolean;
    canRedo: boolean;
    onResetLayout: () => void;
    isSaving: boolean;
    lastSaved: Date | null;
};

export function WorkflowEditorToolbar({
    title,
    onBack,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    onResetLayout,
    isSaving,
    lastSaved,
}: Props) {
    return (
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between px-4 sm:px-6 py-4 gap-4 border-b border-border/50 bg-card/50 backdrop-blur z-10">
            <div className="flex items-center gap-4 w-full md:w-auto min-w-0">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onBack}
                    className="shrink-0 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                >
                    <ArrowLeft className="h-5 w-5" />
                    <span className="sr-only">Back to workflows</span>
                </Button>
                <div className="min-w-0 flex-1">
                    <h1 className="text-lg sm:text-xl font-bold truncate">{title}</h1>
                    <p className="text-xs text-muted-foreground/70">Visual Editor</p>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span className="inline-flex" tabIndex={!canUndo ? 0 : undefined}>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={onUndo}
                                    disabled={!canUndo}
                                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                                >
                                    <Undo className="h-4 w-4" />
                                    <span className="sr-only">Undo</span>
                                </Button>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span className="inline-flex" tabIndex={!canRedo ? 0 : undefined}>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={onRedo}
                                    disabled={!canRedo}
                                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                                >
                                    <Redo className="h-4 w-4" />
                                    <span className="sr-only">Redo</span>
                                </Button>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
                    </Tooltip>
                </TooltipProvider>

                <div className="hidden sm:block h-6 w-px bg-muted mx-2" />

                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="icon"
                                variant="ghost"
                                onClick={onResetLayout}
                                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                            >
                                <RotateCcw className="h-4 w-4" />
                                <span className="sr-only">Reset to auto-layout</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>Reset to Auto-Layout</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
                <div className="flex items-center ml-2 mr-2 text-xs text-muted-foreground/80 min-w-[70px]">
                    {isSaving ? (
                        <div className="flex items-center gap-1.5 animate-pulse text-primary">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span className="hidden sm:inline">Saving...</span>
                        </div>
                    ) : lastSaved ? (
                        <div className="flex items-center gap-1.5 text-primary transition-all duration-500">
                            <Check className="h-3 w-3" />
                            <span className="hidden sm:inline">Saved</span>
                        </div>
                    ) : null}
                </div>
                <div className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                    Autosave on
                </div>
            </div>
        </div>
    );
}
