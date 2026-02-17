"use client"

import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ExternalLink, GitBranch, Lock, Unlock, User } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"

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
import { Spinner } from "@/components/ui/spinner"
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

  const diffSummary = baseBranch && compareBranch ? {
    filesChanged: 0,
    additions: 0,
    deletions: 0,
  } : null
  const changedFiles: Array<{ path: string; status: string }> = []

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  if (!source) {
    return (
      <Card>
        <CardContent className="space-y-4 py-12 text-center">
          <p className="text-muted-foreground">Source not found</p>
          <Link href="/sessions/new">
            <Button variant="outline">Back to new session</Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  const privacy = privacyLabel(source)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href="/sessions/new">
          <Button variant="ghost" size="icon" aria-label="Back to new session">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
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
          <a
            href={`https://github.com/${source.githubRepo.owner}/${source.githubRepo.repo}`}
            target="_blank"
            rel="noreferrer"
          >
            <Button variant="outline" size="sm">
              <ExternalLink className="mr-2 h-4 w-4" />
              GitHub
            </Button>
          </a>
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

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border px-4 py-3">
              <p className="text-xs uppercase text-muted-foreground">Files changed</p>
              <p className="text-2xl font-semibold">{diffSummary?.filesChanged ?? "—"}</p>
            </div>
            <div className="rounded-lg border px-4 py-3">
              <p className="text-xs uppercase text-muted-foreground">Additions</p>
              <p className="text-2xl font-semibold text-emerald-600">
                {diffSummary?.additions ?? "—"}
              </p>
            </div>
            <div className="rounded-lg border px-4 py-3">
              <p className="text-xs uppercase text-muted-foreground">Deletions</p>
              <p className="text-2xl font-semibold text-rose-600">
                {diffSummary?.deletions ?? "—"}
              </p>
            </div>
          </div>

          <div className="rounded-lg border">
            <div className="border-b px-4 py-2 text-sm font-medium">Changed files</div>
            <div className="px-4 py-3 text-sm text-muted-foreground">
              {changedFiles.length > 0 ? (
                <ul className="space-y-2">
                  {changedFiles.map((file) => (
                    <li key={file.path} className="flex items-center justify-between">
                      <span className="font-mono text-xs text-foreground">{file.path}</span>
                      <Badge variant="outline">{file.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Select two branches to view diff details.</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
