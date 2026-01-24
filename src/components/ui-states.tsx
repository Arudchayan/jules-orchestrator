"use client";

import React from "react";
import { AlertCircle, FileQuestion, Inbox, RefreshCw, Loader2 } from "lucide-react";
import { Button, Card, CardContent, Spinner } from "./ui";
import { cn } from "@/lib/utils";

// ============================================
// EMPTY STATE
// ============================================

interface EmptyStateProps {
  icon?: React.ElementType;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const ActionButton = action?.href ? "a" : "button";

  return (
    <Card className={cn("border-dashed", className)}>
      <CardContent className="py-12 text-center">
        <div className="mx-auto h-12 w-12 rounded-xl bg-white/5 flex items-center justify-center mb-4">
          <Icon className="h-6 w-6 text-white/40" />
        </div>
        <h3 className="text-lg font-medium text-white/80 mb-1">{title}</h3>
        {description && (
          <p className="text-sm text-white/50 max-w-sm mx-auto">{description}</p>
        )}
        {action && (
          <ActionButton
            onClick={action.onClick}
            href={action.href}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 transition-colors text-sm font-medium"
          >
            {action.label}
          </ActionButton>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================
// ERROR STATE
// ============================================

type ErrorType = "generic" | "network" | "auth" | "notFound";

interface ErrorStateProps {
  type?: ErrorType;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

const ERROR_DEFAULTS: Record<ErrorType, { title: string; message: string }> = {
  generic: {
    title: "Something went wrong",
    message: "An unexpected error occurred. Please try again.",
  },
  network: {
    title: "Connection issue",
    message: "Unable to connect. Check your network and try again.",
  },
  auth: {
    title: "Authentication required",
    message: "Please sign in or check your API key.",
  },
  notFound: {
    title: "Not found",
    message: "The requested resource could not be found.",
  },
};

export function ErrorState({
  type = "generic",
  title,
  message,
  onRetry,
  retryLabel = "Try Again",
  secondaryAction,
  className,
}: ErrorStateProps) {
  const defaults = ERROR_DEFAULTS[type];
  const displayTitle = title || defaults.title;
  const displayMessage = message || defaults.message;
  const Icon = type === "notFound" ? FileQuestion : AlertCircle;

  return (
    <Card className={cn("border-rose-500/30 bg-rose-500/5", className)}>
      <CardContent className="py-8 text-center">
        <div className="mx-auto h-12 w-12 rounded-xl bg-rose-500/20 flex items-center justify-center mb-4">
          <Icon className="h-6 w-6 text-rose-400" />
        </div>
        <h3 className="text-lg font-medium text-rose-200 mb-1">{displayTitle}</h3>
        <p className="text-sm text-white/60 max-w-sm mx-auto mb-4">{displayMessage}</p>
        <div className="flex gap-3 justify-center">
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-4 w-4" />
              {retryLabel}
            </Button>
          )}
          {secondaryAction && (
            secondaryAction.href ? (
              <a href={secondaryAction.href}>
                <Button variant="ghost" size="sm">
                  {secondaryAction.label}
                </Button>
              </a>
            ) : (
              <Button variant="ghost" size="sm" onClick={secondaryAction.onClick}>
                {secondaryAction.label}
              </Button>
            )
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================
// LOADING STATE
// ============================================

type LoadingVariant = "page" | "card" | "inline" | "overlay";

interface LoadingStateProps {
  variant?: LoadingVariant;
  message?: string;
  className?: string;
}

export function LoadingState({
  variant = "card",
  message = "Loading...",
  className,
}: LoadingStateProps) {
  if (variant === "inline") {
    return (
      <div className={cn("flex items-center gap-2 text-white/60", className)}>
        <Spinner className="h-4 w-4" />
        <span className="text-sm">{message}</span>
      </div>
    );
  }

  if (variant === "overlay") {
    return (
      <div className={cn("absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-10", className)}>
        <div className="bg-slate-900/90 rounded-xl p-6 text-center">
          <Spinner className="h-8 w-8 mx-auto mb-3" />
          <p className="text-sm text-white/60">{message}</p>
        </div>
      </div>
    );
  }

  if (variant === "page") {
    return (
      <div className={cn("min-h-[60vh] flex flex-col items-center justify-center", className)}>
        <Spinner className="h-10 w-10 text-indigo-400 mb-4" />
        <p className="text-white/50">{message}</p>
      </div>
    );
  }

  // card variant (default)
  return (
    <Card className={cn("border-dashed", className)}>
      <CardContent className="py-12 flex flex-col items-center justify-center">
        <Spinner className="h-8 w-8 text-indigo-400 mb-3" />
        <p className="text-sm text-white/50">{message}</p>
      </CardContent>
    </Card>
  );
}

// ============================================
// SKELETON COMPONENTS
// ============================================

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-white/10 rounded",
        className
      )}
    />
  );
}

export function SkeletonCard({ className }: SkeletonProps) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="p-5 space-y-3">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      </CardContent>
    </Card>
  );
}

export function SkeletonList({ count = 3, className }: SkeletonProps & { count?: number }) {
  return (
    <div className={cn("space-y-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function SkeletonGrid({ count = 6, className }: SkeletonProps & { count?: number }) {
  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

// ============================================
// COMBINED ASYNC STATE WRAPPER
// ============================================

interface AsyncStateProps<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error?: Error | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: EmptyStateProps["action"];
  loadingMessage?: string;
  loadingVariant?: LoadingVariant;
  isEmpty?: (data: T) => boolean;
  children: (data: T) => React.ReactNode;
}

export function AsyncState<T>({
  data,
  isLoading,
  isError,
  error,
  onRetry,
  emptyTitle = "No data",
  emptyDescription,
  emptyAction,
  loadingMessage = "Loading...",
  loadingVariant = "card",
  isEmpty,
  children,
}: AsyncStateProps<T>) {
  if (isLoading) {
    return <LoadingState variant={loadingVariant} message={loadingMessage} />;
  }

  if (isError) {
    const errorMessage = error?.message;
    const isNetworkError = errorMessage && /network|fetch|timeout/i.test(errorMessage);
    const isAuthError = errorMessage && /401|403|unauthorized|forbidden/i.test(errorMessage);

    return (
      <ErrorState
        type={isAuthError ? "auth" : isNetworkError ? "network" : "generic"}
        message={errorMessage}
        onRetry={onRetry}
        secondaryAction={isAuthError ? { label: "Go to Settings", href: "/settings" } : undefined}
      />
    );
  }

  if (!data || (isEmpty && isEmpty(data))) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return <>{children(data)}</>;
}
