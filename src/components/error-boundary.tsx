"use client";

import React from "react";
import { AlertTriangle, RefreshCw, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { logger } from "@/lib/client-logger";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  isCopied: boolean;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  /** Compact section-level fallback (no min-height card). Default is page-sized. */
  variant?: "default" | "compact";
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private copyTimeout: NodeJS.Timeout | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, isCopied: false };
  }

  componentWillUnmount() {
    if (this.copyTimeout) {
      clearTimeout(this.copyTimeout);
    }
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.setState({ errorInfo });
    this.props.onError?.(error, errorInfo);
    logger.error({ error, errorInfo }, "ErrorBoundary caught error");
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null, errorInfo: null, isCopied: false });
  };

  handleCopy = async (e: React.MouseEvent): Promise<void> => {
    e.preventDefault();
    e.stopPropagation();

    const { error, errorInfo } = this.state;
    if (!error) return;

    const textToCopy = `Error: ${error.message}\n\nStack:\n${error.stack || "N/A"}\n\nComponent Stack:\n${
      errorInfo?.componentStack || "N/A"
    }`;

    try {
      await navigator.clipboard.writeText(textToCopy);
      this.setState({ isCopied: true });
      if (this.copyTimeout) clearTimeout(this.copyTimeout);
      this.copyTimeout = setTimeout(() => {
        this.setState({ isCopied: false });
      }, 2000);
    } catch (err) {
      logger.error({ err }, "Failed to copy error details");
    }
  };

  renderCompactFallback(): React.ReactNode {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-6 text-center"
      >
        <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden />
        <p className="text-sm font-medium text-destructive">Something went wrong</p>
        <Button variant="outline" size="sm" onClick={this.handleReset}>
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  renderDefaultFallback(): React.ReactNode {
    return (
      <div className="min-h-[400px] flex items-center justify-center p-8">
        <Card role="alert" aria-live="assertive" className="max-w-md w-full border-destructive/30 bg-destructive/10">
          <CardHeader className="text-center">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
              <AlertTriangle className="h-8 w-8 text-destructive" />
            </div>
            <CardTitle className="text-destructive">Something went wrong</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground/80 text-center">
              An unexpected error occurred. Try refreshing the page or click below to retry.
            </p>
            {this.state.error && (
              <details className="text-xs bg-background/20 rounded-lg p-3 relative group">
                <summary className="cursor-pointer text-muted-foreground/70 hover:text-muted-foreground pr-8">
                  Technical details
                </summary>
                <button
                  onClick={this.handleCopy}
                  className="absolute right-2 top-2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted opacity-0 group-hover:opacity-100 transition-all focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring"
                  title="Copy error details"
                >
                  <span className="sr-only">{this.state.isCopied ? "Copied error details" : "Copy error details"}</span>
                  {this.state.isCopied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <pre className="mt-2 overflow-auto text-destructive whitespace-pre-wrap">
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

  render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      if (this.props.variant === "compact") {
        return this.renderCompactFallback();
      }
      return this.renderDefaultFallback();
    }

    return this.props.children;
  }
}

