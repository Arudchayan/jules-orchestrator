"use client"

import type { Source } from "@/lib/jules-api"

interface SourceDetailsProps {
  selectedSourceObj: Source | undefined
  sourceLoading: boolean
  sourceDetails: Source | null | undefined
  selectedSourceId: string
  defaultBranchName: string
  branchOptions: { displayName: string }[]
}

export function SourceDetails({
  selectedSourceObj,
  sourceLoading,
  sourceDetails,
  selectedSourceId,
  defaultBranchName,
  branchOptions,
}: SourceDetailsProps) {
  if (!selectedSourceObj) return null

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Repository Details</p>
          <p className="text-xs text-muted-foreground">
            {sourceLoading ? "Loading repository data..." : "Fetched from Jules"}
          </p>
        </div>
        <span className="text-xs text-muted-foreground">ID: {selectedSourceId}</span>
      </div>
      <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Owner</span>
          <span className="font-medium">
            {sourceDetails?.githubRepo?.owner ||
              selectedSourceObj.githubRepo?.owner ||
              "Unknown"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Default branch</span>
          <span className="font-medium">{defaultBranchName}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Visibility</span>
          <span className="font-medium">
            {(sourceDetails?.githubRepo?.isPrivate ??
              selectedSourceObj.githubRepo?.isPrivate)
              ? "Private"
              : "Public"}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {branchOptions.length > 0 ? (
            branchOptions.map((b) => (
              <span
                key={b.displayName}
                className="rounded-full border bg-background px-2 py-1 text-muted-foreground"
              >
                {b.displayName}
              </span>
            ))
          ) : (
            <span className="text-muted-foreground">No branches available</span>
          )}
        </div>
      </div>
    </div>
  )
}
