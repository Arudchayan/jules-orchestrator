"use client";

import { useMemo, useState } from "react";
import { Check, Copy, GitPullRequest } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { type SessionOutput } from "@/lib/jules-api";
import { cn } from "@/lib/utils";

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  open: "default",
  merged: "default",
  closed: "destructive",
  draft: "secondary",
};

// Optimization: Shared formatter to prevent parsing locale on every loop iteration
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric'
})

function formatDate(value?: string) {
  if (!value) return "Unknown";
  const parsedTime = Date.parse(value);
  if (Number.isNaN(parsedTime)) return value;
  return dateTimeFormatter.format(parsedTime);
}

function formatStatus(status?: string) {
  if (!status) return "Unknown";
  return status.replace(/_/g, " ");
}

export function PullRequestOutputs({ outputs }: { outputs: SessionOutput[] }) {
  const pullRequests = useMemo(() => {
    const prs = [];
    for (const output of outputs) {
      if (output.pullRequest) {
        prs.push(output.pullRequest);
      }
    }
    return prs;
  }, [outputs]);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  if (pullRequests.length === 0) return null;

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedUrl(url);
      toast.success("Pull request URL copied.");
      setTimeout(() => setCopiedUrl((current) => (current === url ? null : current)), 2000);
    } catch (error) {
      console.error("Failed to copy PR URL", error);
      toast.error("Unable to copy URL. Please try again.");
    }
  };

  return (
    <Card className="border border-primary/20 bg-primary/5">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center gap-2 text-primary dark:text-primary">
          <GitPullRequest className="h-4 w-4" />
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em]">PR Outputs</h2>
        </div>
        <div className="space-y-4">
          {pullRequests.map((pullRequest, index) => {
            if (!pullRequest) return null;
            const statusLabel = formatStatus(pullRequest.status);
            const statusVariant = STATUS_VARIANTS[pullRequest.status?.toLowerCase() ?? ""] ?? "default";
            const isCopied = copiedUrl === pullRequest.url;

            return (
              <div
                key={`${pullRequest.url}-${index}`}
                className="rounded-xl border bg-card p-4 space-y-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">{pullRequest.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {pullRequest.description || "No description provided."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusVariant}>{statusLabel}</Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopy(pullRequest.url)}
                      className={cn("h-8 text-xs", isCopied && "border-primary text-primary")}
                      aria-label="Copy pull request URL"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy URL
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border bg-muted/20 p-3">
                    <p className="text-[10px] uppercase tracking-wider opacity-70">Author</p>
                    <p className="mt-1 font-medium text-foreground">
                      {pullRequest.author || "Unknown"}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-3">
                    <p className="text-[10px] uppercase tracking-wider opacity-70">Created</p>
                    <p className="mt-1 font-medium text-foreground">{formatDate(pullRequest.createdAt)}</p>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-3">
                    <p className="text-[10px] uppercase tracking-wider opacity-70">Updated</p>
                    <p className="mt-1 font-medium text-foreground">{formatDate(pullRequest.updatedAt)}</p>
                  </div>
                  <div className="rounded-lg border bg-muted/20 p-3">
                    <p className="text-[10px] uppercase tracking-wider opacity-70">URL</p>
                    <a
                      href={pullRequest.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 block truncate text-primary hover:underline"
                    >
                      {pullRequest.url}
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
