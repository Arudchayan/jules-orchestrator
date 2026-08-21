"use client"

import type { Source } from "@/modules/jules-bridge"

interface SourceDetailsProps {
  selectedSourceObj: Source | undefined
  sourceLoading: boolean
  sourceDetails: Source | null | undefined
  selectedSourceId: string
  defaultBranchName: string
  branchOptions: { displayName: string }[]
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function BranchTags({ branchOptions }: { branchOptions: { displayName: string }[] }) {
  if (branchOptions.length === 0) {
    return <span className="text-muted-foreground">No branches available</span>
  }
  return (
    <>
      {branchOptions.map((b) => (
        <span
          key={b.displayName}
          className="rounded-full border bg-background px-2 py-1 text-muted-foreground"
        >
          {b.displayName}
        </span>
      ))}
    </>
  )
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

  const owner =
    sourceDetails?.githubRepo?.owner ||
    selectedSourceObj.githubRepo?.owner ||
    "Unknown"
  const isPrivate =
    sourceDetails?.githubRepo?.isPrivate ??
    selectedSourceObj.githubRepo?.isPrivate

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
        <DetailRow label="Owner" value={owner} />
        <DetailRow label="Default branch" value={defaultBranchName} />
        <DetailRow label="Visibility" value={isPrivate ? "Private" : "Public"} />
        <div className="flex flex-wrap gap-2 text-xs">
          <BranchTags branchOptions={branchOptions} />
        </div>
      </div>
    </div>
  )
}
