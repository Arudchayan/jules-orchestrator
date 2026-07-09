"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeft, Check, LayoutGrid, Loader2, Redo, RotateCcw, Save, Undo } from "lucide-react";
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
    onSaveLayout: () => void;
    onSave: () => void;
    /** True when this workflow already had saved canvas positions in storage */
    hasPersistedLayout?: boolean;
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
    onSaveLayout,
    onSave,
    hasPersistedLayout = false,
}: Props) {
    return (
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between px-4 sm:px-6 py-4 gap-4 border-b border-border/50 bg-card/50 backdrop-blur z-10">
            <div className="flex items-center gap-4 w-full md:w-auto min-w-0">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onBack}
                    aria-label="Back to workflows"
                    className="shrink-0 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                >
                    <ArrowLeft className="h-5 w-5" />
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
                            <span className="inline-flex">
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={onUndo}
                                    disabled={!canUndo}
                                    aria-label="Undo"
                                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                                >
                                    <Undo className="h-4 w-4" />
                                </Button>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span className="inline-flex">
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={onRedo}
                                    disabled={!canRedo}
                                    aria-label="Redo"
                                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                                >
                                    <Redo className="h-4 w-4" />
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
                                aria-label="Reset to auto-layout"
                                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0"
                            >
                                <RotateCcw className="h-4 w-4" />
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

                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={onSaveLayout}
                                className="hidden sm:flex min-h-[44px] sm:min-h-0"
                            >
                                <LayoutGrid className="h-4 w-4 mr-2" />
                                <span className="hidden lg:inline">Save Layout</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            {hasPersistedLayout
                                ? "Overwrite stored node positions for this workflow (steps stay the same)."
                                : "Persist the current canvas layout (node positions) for this workflow."}
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button size="sm" onClick={onSave} className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0">
                                <Save className="h-4 w-4 mr-2" />
                                <span className="hidden lg:inline">Save Now</span>
                                <span className="lg:hidden">Save</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            {hasPersistedLayout
                                ? "Save workflow steps, links, and the latest canvas layout."
                                : "Save workflow steps and links (layout updates when you use Save Layout or auto-save)."}
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            </div>
        </div>
    );
}
