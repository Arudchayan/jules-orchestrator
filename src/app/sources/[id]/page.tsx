"use client"

import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ExternalLink, GitBranch, Lock, Unlock, User } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"

import { EmptyState } from "@/components/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { getJulesClient, getSourceId, type Source } from "@/lib/jules-api"

const privacyLabel = (source?: Source) => {
  if (!source?.githubRepo) return "Unknown"
  return source.githubRepo.isPrivate ? "Private" : "Public"
}

export default function SourceDetailPage() {
  const params = useParams()
  const client = getJulesClient()
  const sourceId = params.id as string
  const [baseBranch, setBaseBranch] = useState<string>("")
  const [compareBranch, setCompareBranch] = useState<string>("")

  const { data: source, isLoading } = useQuery({
    queryKey: ["source", sourceId],
    queryFn: () => client?.getSource(sourceId) ?? Promise.resolve(null),
    enabled: !!client && !!sourceId,
  })

  const displayName = source?.githubRepo
    ? `${source.githubRepo.owner}/${source.githubRepo.repo}`
    : source?.name ?? sourceId
  const defaultBranch = source?.githubRepo?.defaultBranch?.displayName ?? "Unknown"
  const branches = useMemo(() => source?.githubRepo?.branches ?? [], [source])
  const branchOptions = useMemo(
    () => branches.map((branch) => branch.displayName),
    [branches]
  )
  const hasBranchOptions = branchOptions.length > 0

  useEffect(() => {
    if (!hasBranchOptions) return

    const timer = setTimeout(() => {
      if (!baseBranch) {
        const fallbackBase =
          branchOptions.find((branch) => branch === defaultBranch) ?? branchOptions[0]
        setBaseBranch(fallbackBase)
      }

      if (!compareBranch) {
        const fallbackBranch =
          branchOptions.find((branch) => branch !== defaultBranch) ?? branchOptions[0]
        setCompareBranch(fallbackBranch)
      }
    }, 0)

    return () => clearTimeout(timer)
  }, [baseBranch, branchOptions, compareBranch, defaultBranch, hasBranchOptions])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 py-8" aria-busy="true" aria-label="Loading source">
        <Skeleton className="h-9 w-48" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-64" />
            <Skeleton className="mt-2 h-4 w-full max-w-lg" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-28 rounded-full" />
            </div>
            <Skeleton className="h-10 w-full max-w-md" />
            <Skeleton className="h-10 w-full max-w-md" />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!source) {
    return (
      <EmptyState
        icon={GitBranch}
        title="Source not found"
        description="The requested repository could not be found."
        action={
          <Button variant="outline" asChild>
            <Link href="/sessions/new">Back to new session</Link>
          </Button>
        }
      />
    )
  }

  const privacy = privacyLabel(source)
  const compareUrl =
    source.githubRepo &&
    baseBranch &&
    compareBranch &&
    baseBranch !== compareBranch
      ? `https://github.com/${source.githubRepo.owner}/${source.githubRepo.repo}/compare/${encodeURIComponent(baseBranch)}...${encodeURIComponent(compareBranch)}`
      : null

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/sessions/new" aria-label="Back to new session">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold">{displayName}</h1>
            <Badge variant={privacy === "Private" ? "secondary" : "outline"}>{privacy}</Badge>
          </div>
          <p className="mt-1 text-muted-foreground">
            Source ID: {getSourceId(source)}
          </p>
        </div>
        {source.githubRepo && (
          <Button variant="outline" size="sm" asChild>
            <a
              href={`https://github.com/${source.githubRepo.owner}/${source.githubRepo.repo}`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              GitHub
            </a>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Repository Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <User className="h-4 w-4" />
              <span>Owner</span>
            </div>
            <span className="font-medium">{source.githubRepo?.owner ?? "Unknown"}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <GitBranch className="h-4 w-4" />
              <span>Default branch</span>
            </div>
            <span className="font-medium">{defaultBranch}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              {privacy === "Private" ? (
                <Lock className="h-4 w-4" />
              ) : (
                <Unlock className="h-4 w-4" />
              )}
              <span>Visibility</span>
            </div>
            <span className="font-medium">{privacy}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Branches</CardTitle>
        </CardHeader>
        <CardContent>
          {branches.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {branches.map((branch) => (
                <Badge key={branch.displayName} variant="secondary">
                  {branch.displayName}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No branch data available.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Compare branches</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Base branch</p>
              <Select value={baseBranch} onValueChange={setBaseBranch} disabled={!hasBranchOptions}>
                <SelectTrigger>
                  <SelectValue placeholder="Select base branch" />
                </SelectTrigger>
                <SelectContent>
                  {branchOptions.map((branch) => (
                    <SelectItem key={branch} value={branch}>
                      {branch}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Compare to</p>
              <Select
                value={compareBranch}
                onValueChange={setCompareBranch}
                disabled={!hasBranchOptions}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select compare branch" />
                </SelectTrigger>
                <SelectContent>
                  {branchOptions.map((branch) => (
                    <SelectItem key={branch} value={branch}>
                      {branch}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              Use GitHub&apos;s native compare view for accurate commit and file-level changes between branches.
            </p>
            {compareUrl ? (
              <Button variant="outline" size="sm" asChild>
                <a href={compareUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open GitHub compare
                </a>
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Select two different branches to open the comparison.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
