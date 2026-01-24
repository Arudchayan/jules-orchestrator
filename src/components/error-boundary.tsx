"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "./ui";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.setState({ errorInfo });
    this.props.onError?.(error, errorInfo);
    console.error("ErrorBoundary caught error:", error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-[400px] flex items-center justify-center p-8">
          <Card className="max-w-md w-full border-rose-500/30 bg-rose-500/5">
            <CardHeader className="text-center">
              <div className="mx-auto h-16 w-16 rounded-2xl bg-rose-500/20 flex items-center justify-center mb-4">
                <AlertTriangle className="h-8 w-8 text-rose-400" />
              </div>
              <CardTitle className="text-rose-200">Something went wrong</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-white/60 text-center">
                An unexpected error occurred. Try refreshing the page or click below to retry.
              </p>
              {this.state.error && (
                <details className="text-xs bg-black/20 rounded-lg p-3">
                  <summary className="cursor-pointer text-white/50 hover:text-white/70">
                    Technical details
                  </summary>
                  <pre className="mt-2 overflow-auto text-rose-300/80 whitespace-pre-wrap">
                    {this.state.error.message}
                  </pre>
                </details>
              )}
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={this.handleReset}>
                  <RefreshCw className="h-4 w-4" />
                  Try Again
                </Button>
                <Button variant="ghost" onClick={() => window.location.reload()}>
                  Refresh Page
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

// Hook for functional components to trigger error boundary
export function useErrorHandler(): (error: Error) => void {
  const [, setError] = React.useState<Error | null>(null);

  return React.useCallback((error: Error) => {
    setError(() => {
      throw error;
    });
  }, []);
}

// Page-level error boundary with more context
interface PageErrorBoundaryProps {
  children: React.ReactNode;
  pageName?: string;
}

export function PageErrorBoundary({ children, pageName }: PageErrorBoundaryProps): React.ReactNode {
  return (
    <ErrorBoundary
      onError={(error) => {
        // Log to console with page context
        console.error(`Error in ${pageName || "page"}:`, error);
      }}
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center p-8">
          <Card className="max-w-lg w-full border-rose-500/30 bg-rose-500/5">
            <CardHeader className="text-center">
              <div className="mx-auto h-20 w-20 rounded-3xl bg-rose-500/20 flex items-center justify-center mb-4">
                <AlertTriangle className="h-10 w-10 text-rose-400" />
              </div>
              <CardTitle className="text-2xl text-rose-200">
                {pageName ? `Error loading ${pageName}` : "Page Error"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-white/60">
                We encountered an issue loading this page. This has been logged for review.
              </p>
              <div className="flex gap-3 justify-center">
                <Button onClick={() => window.location.reload()}>
                  <RefreshCw className="h-4 w-4" />
                  Reload Page
                </Button>
                <Button variant="outline" onClick={() => window.history.back()}>
                  Go Back
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}
