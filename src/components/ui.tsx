"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Button Component
const buttonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    {
        variants: {
            variant: {
                default:
                    "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:scale-[1.02]",
                destructive:
                    "bg-gradient-to-r from-red-500 to-rose-600 text-white shadow-lg shadow-red-500/25 hover:shadow-red-500/40",
                outline:
                    "border border-white/10 bg-white/5 backdrop-blur-sm hover:bg-white/10 hover:border-white/20",
                secondary:
                    "bg-white/10 text-white hover:bg-white/20",
                ghost: "hover:bg-white/10",
                link: "text-indigo-400 underline-offset-4 hover:underline",
            },
            size: {
                default: "h-10 px-4 py-2",
                sm: "h-8 rounded-md px-3 text-xs",
                lg: "h-12 rounded-xl px-8 text-base",
                icon: "h-10 w-10",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    }
);

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> { }

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, ...props }, ref) => {
        return (
            <button
                className={cn(buttonVariants({ variant, size, className }))}
                ref={ref}
                {...props}
            />
        );
    }
);
Button.displayName = "Button";

// Card Component
export const Card = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
    <div
        ref={ref}
        className={cn(
            "rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-xl shadow-2xl",
            className
        )}
        {...props}
    />
));
Card.displayName = "Card";

export const CardHeader = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
    <div
        ref={ref}
        className={cn("flex flex-col space-y-1.5 p-6", className)}
        {...props}
    />
));
CardHeader.displayName = "CardHeader";

export const CardTitle = React.forwardRef<
    HTMLParagraphElement,
    React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
    <h3
        ref={ref}
        className={cn("text-xl font-semibold leading-none tracking-tight", className)}
        {...props}
    />
));
CardTitle.displayName = "CardTitle";

export const CardDescription = React.forwardRef<
    HTMLParagraphElement,
    React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
    <p
        ref={ref}
        className={cn("text-sm text-white/60", className)}
        {...props}
    />
));
CardDescription.displayName = "CardDescription";

export const CardContent = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
    <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
));
CardContent.displayName = "CardContent";

// Input Component
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ className, type, error, ...props }, ref) => {
        return (
            <input
                type={type}
                className={cn(
                    "flex h-10 w-full rounded-lg border bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 transition-all duration-200 backdrop-blur-sm",
                    error
                        ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/50"
                        : "border-white/10 focus:border-indigo-500 focus:ring-indigo-500/50",
                    className
                )}
                aria-invalid={!!error}
                ref={ref}
                {...props}
            />
        );
    }
);
Input.displayName = "Input";

// Textarea Component
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
    ({ className, error, ...props }, ref) => {
        return (
            <textarea
                className={cn(
                    "flex min-h-[100px] w-full rounded-lg border bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 transition-all duration-200 backdrop-blur-sm resize-none",
                    error
                        ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/50"
                        : "border-white/10 focus:border-indigo-500 focus:ring-indigo-500/50",
                    className
                )}
                aria-invalid={!!error}
                ref={ref}
                {...props}
            />
        );
    }
);
Textarea.displayName = "Textarea";

// Badge Component
const badgeVariants = cva(
    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
    {
        variants: {
            variant: {
                default: "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30",
                success: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
                warning: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
                error: "bg-red-500/20 text-red-300 border border-red-500/30",
                secondary: "bg-white/10 text-white/70 border border-white/20",
            },
        },
        defaultVariants: {
            variant: "default",
        },
    }
);

export interface BadgeProps
    extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> { }

export function Badge({ className, variant, ...props }: BadgeProps) {
    return (
        <div className={cn(badgeVariants({ variant }), className)} {...props} />
    );
}

// Status indicator for session states
// Optimization: Constants hoisted outside component to prevent reallocation on every render
const SESSION_STATUS_VARIANTS: Record<string, VariantProps<typeof badgeVariants>["variant"]> = {
    QUEUED: "secondary",
    PLANNING: "default",
    AWAITING_PLAN_APPROVAL: "warning",
    AWAITING_USER_FEEDBACK: "warning",
    IN_PROGRESS: "default",
    PAUSED: "secondary",
    COMPLETED: "success",
    FAILED: "error",
};

const SESSION_STATUS_LABELS: Record<string, string> = {
    QUEUED: "Queued",
    PLANNING: "Planning",
    AWAITING_PLAN_APPROVAL: "Awaiting Approval",
    AWAITING_USER_FEEDBACK: "Needs Feedback",
    IN_PROGRESS: "Running",
    PAUSED: "Paused",
    COMPLETED: "Completed",
    FAILED: "Failed",
};

// Optimization: Define constant outside component to avoid reallocation on every render
const ANIMATING_STATES = ["IN_PROGRESS", "PLANNING"];

export interface SessionStatusProps {
    state: string;
}

export function SessionStatus({ state }: SessionStatusProps) {
    return (
        <Badge variant={SESSION_STATUS_VARIANTS[state] || "secondary"}>
            <span className="relative flex h-2 w-2 mr-1.5">
                {ANIMATING_STATES.includes(state) && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75" />
                )}
                <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
            </span>
            {SESSION_STATUS_LABELS[state] || state}
        </Badge>
    );
}

// Modal Component
export function Modal({
    isOpen,
    onClose,
    title,
    children,
}: {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
}) {
    const dialogRef = React.useRef<HTMLDivElement>(null);
    const previouslyFocusedRef = React.useRef<HTMLElement | null>(null);
    const hiddenElementsRef = React.useRef(new Map<Element, string | null>());
    const [portalElement, setPortalElement] = React.useState<HTMLElement | null>(null);
    const titleId = React.useId();
    const descriptionId = React.useId();

    React.useEffect(() => {
        if (typeof document === "undefined") return;
        const element = document.createElement("div");
        element.dataset.modalRoot = "true";
        document.body.appendChild(element);
        setPortalElement(element);

        return () => {
            document.body.removeChild(element);
        };
    }, []);

    React.useEffect(() => {
        if (!isOpen || !portalElement) return;

        previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

        const getFocusableElements = (container: HTMLElement | null) => {
            if (!container) return [];
            const focusableSelector = [
                "button",
                "[href]",
                "input",
                "select",
                "textarea",
                "[tabindex]:not([tabindex='-1'])",
            ].join(",");
            return Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
                (element) => !element.hasAttribute("disabled") && !element.getAttribute("aria-hidden")
            );
        };

        const focusableElements = getFocusableElements(dialogRef.current);
        const initialFocus = focusableElements[0] ?? dialogRef.current;

        if (initialFocus) {
            requestAnimationFrame(() => {
                initialFocus.focus();
            });
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
            }

            if (event.key !== "Tab") return;
            const focusable = getFocusableElements(dialogRef.current);
            if (focusable.length === 0) {
                event.preventDefault();
                dialogRef.current?.focus();
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const activeElement = document.activeElement;

            if (event.shiftKey && activeElement === first) {
                event.preventDefault();
                last.focus();
                return;
            }

            if (!event.shiftKey && activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        const hiddenElements = hiddenElementsRef.current;
        hiddenElements.clear();
        Array.from(document.body.children).forEach((child) => {
            if (child === portalElement) return;
            const previousValue = child.getAttribute("aria-hidden");
            hiddenElements.set(child, previousValue);
            child.setAttribute("aria-hidden", "true");
            child.setAttribute("inert", "");
        });

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            hiddenElements.forEach((value, element) => {
                if (value === null) {
                    element.removeAttribute("aria-hidden");
                } else {
                    element.setAttribute("aria-hidden", value);
                }
                element.removeAttribute("inert");
            });
            hiddenElements.clear();
            previouslyFocusedRef.current?.focus();
        };
    }, [isOpen, onClose, portalElement]);

    if (!isOpen || !portalElement) return null;

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div
                ref={dialogRef}
                className="w-full max-w-lg animate-in zoom-in-95 duration-200"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
            >
                <Card className="border-indigo-500/20">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xl" id={titleId}>
                            {title}
                        </CardTitle>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onClose}
                            className="h-8 w-8 p-0"
                            aria-label="Close modal"
                        >
                            &times;
                        </Button>
                    </CardHeader>
                    <CardContent className="pt-4" id={descriptionId}>
                        {children}
                    </CardContent>
                </Card>
            </div>
        </div>,
        portalElement
    );
}

// Loading Spinner
export interface SpinnerProps extends React.SVGProps<SVGSVGElement> {
    label?: string;
}

export function Spinner({ className, label = "Loading", ...props }: SpinnerProps) {
    return (
        <svg
            role="status"
            aria-label={label}
            className={cn("animate-spin h-5 w-5 text-white", className)}
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            {...props}
        >
            <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
            />
            <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
        </svg>
    );
}
