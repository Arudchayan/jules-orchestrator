import { useEffect } from "react";

type Args = {
    onUndo: () => void;
    onRedo: () => void;
};

export function useWorkflowEditorShortcuts({ onUndo, onRedo }: Args) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "z") {
                if (e.shiftKey) {
                    onRedo();
                } else {
                    onUndo();
                }
                e.preventDefault();
            } else if ((e.metaKey || e.ctrlKey) && e.key === "y") {
                onRedo();
                e.preventDefault();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onUndo, onRedo]);
}
