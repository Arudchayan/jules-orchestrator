import { useEffect } from "react";
import { isTypingInInput } from "@/lib/utils";

type Args = {
    onUndo: () => void;
    onRedo: () => void;
    onSave: () => void;
};

export function useWorkflowEditorShortcuts({ onUndo, onRedo, onSave }: Args) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isTypingInInput(e)) return;
            if (document.querySelector('[role="dialog"]')) return;

            // High Value Feature: Implement standard productivity shortcuts
            // Command/Ctrl + S to save the workflow, preventing accidental data loss
            if ((e.metaKey || e.ctrlKey) && e.key === "s") {
                e.preventDefault();
                onSave();
            } else if ((e.metaKey || e.ctrlKey) && e.key === "z") {
                if (e.shiftKey) {
                    onRedo();
                } else {
                    onUndo();
                }
                e.preventDefault();
            } else if ((e.metaKey || e.ctrlKey) && e.key === "y") {
                e.preventDefault();
                onRedo();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onUndo, onRedo, onSave]);
}
