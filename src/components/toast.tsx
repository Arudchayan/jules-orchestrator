"use client";

/**
 * @deprecated This custom toast system has been replaced by sonner's toast().
 * All usage has been migrated to `import { toast } from "sonner"`.
 * This file is kept for reference only and will be removed in a future cleanup.
 */
import * as React from "react";
import { createContext, useContext, useState, useCallback } from "react";
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastType = "success" | "error" | "info" | "warning";

interface Toast {
    id: string;
    type: ToastType;
    title: string;
    description?: string;
    duration?: number;
}

interface ToastContextValue {
    toasts: Toast[];
    addToast: (toast: Omit<Toast, "id">) => string;
    removeToast: (id: string) => void;
    success: (title: string, description?: string) => string;
    error: (title: string, description?: string) => string;
    info: (title: string, description?: string) => string;
    warning: (title: string, description?: string) => string;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error("useToast must be used within a ToastProvider");
    }
    return context;
}

const TOAST_ICONS = {
    success: CheckCircle,
    error: AlertCircle,
    info: Info,
    warning: AlertTriangle,
} as const;

const TOAST_STYLES = {
    success: "border-primary/30 bg-primary/10",
    error: "border-destructive/30 bg-destructive/10",
    info: "border-primary/30 bg-primary/10",
    warning: "border-accent/30 bg-accent/10",
} as const;

const TOAST_ICON_STYLES = {
    success: "text-primary",
    error: "text-destructive",
    info: "text-primary",
    warning: "text-accent",
} as const;

function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: () => void }) {
    const Icon = TOAST_ICONS[toast.type];

    React.useEffect(() => {
        const duration = toast.duration ?? 5000;
        if (duration > 0) {
            const timer = setTimeout(onRemove, duration);
            return () => clearTimeout(timer);
        }
    }, [toast.duration, onRemove]);

    const isError = toast.type === "error" || toast.type === "warning";

    return (
        <div
            className={cn(
                "pointer-events-auto w-full max-w-sm rounded-xl border p-4 shadow-lg backdrop-blur-xl animate-in slide-in-from-right-full duration-300",
                TOAST_STYLES[toast.type]
            )}
            role={isError ? "alert" : "status"}
            aria-live={isError ? "assertive" : "polite"}
        >
            <div className="flex items-start gap-3">
                <Icon className={cn("h-5 w-5 mt-0.5 flex-shrink-0", TOAST_ICON_STYLES[toast.type])} />
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{toast.title}</p>
                    {toast.description && (
                        <p className="mt-1 text-sm text-muted-foreground">{toast.description}</p>
                    )}
                </div>
                <button
                    onClick={onRemove}
                    className="flex-shrink-0 rounded-lg p-1 text-muted-foreground/70 hover:text-foreground hover:bg-muted transition-colors"
                    aria-label="Close notification"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
        </div>
    );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const addToast = useCallback((toast: Omit<Toast, "id">) => {
        const id = crypto.randomUUID();
        setToasts((prev) => [...prev, { ...toast, id }]);
        return id;
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const success = useCallback(
        (title: string, description?: string) => addToast({ type: "success", title, description }),
        [addToast]
    );

    const error = useCallback(
        (title: string, description?: string) => addToast({ type: "error", title, description }),
        [addToast]
    );

    const info = useCallback(
        (title: string, description?: string) => addToast({ type: "info", title, description }),
        [addToast]
    );

    const warning = useCallback(
        (title: string, description?: string) => addToast({ type: "warning", title, description }),
        [addToast]
    );

    return (
        <ToastContext.Provider value={{ toasts, addToast, removeToast, success, error, info, warning }}>
            {children}
            {/* Toast Container */}
            <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
                {toasts.map((toast) => (
                    <ToastItem
                        key={toast.id}
                        toast={toast}
                        onRemove={() => removeToast(toast.id)}
                    />
                ))}
            </div>
        </ToastContext.Provider>
    );
}
