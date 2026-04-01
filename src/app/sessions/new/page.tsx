"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, Layers, Play, Sparkles } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import * as React from "react"
import { useState, useEffect } from "react"

import { Button } from "@/components/ui/button"

import { useCallback } from "react"

function RateLimitCooldown({ resetTime, onExpire }: { resetTime: number, onExpire: () => void }) {
  const [remainingSecs, setRemainingSecs] = useState<number>(() => resetTime - Math.floor(Date.now() / 1000))

  const handleExpire = useCallback(() => {
    onExpire();
  }, [onExpire]);

  useEffect(() => {
    const calculateRemaining = () => resetTime - Math.floor(Date.now() / 1000);

    let isMounted = true;

    if (calculateRemaining() <= 0) {
      handleExpire();
      return;
    }

    const interval = setInterval(() => {
      if (!isMounted) return;
      const remaining = calculateRemaining();
      setRemainingSecs(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        handleExpire();
      }
    }, 1000)

    return () => {
      isMounted = false;
      clearInterval(interval)
    }
  }, [resetTime, handleExpire])

  if (remainingSecs <= 0) return null

  return (
    <p className="text-xs text-destructive">
      Rate limit exceeded. Try again in {remainingSecs}s.
    </p>
  )
}
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { getJulesClient, getSessionId, getSourceId } from "@/lib/jules-api"
import { useAppStore } from "@/lib/store"

export default function NewSessionPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const client = getJulesClient()
  const { templates, rateLimitRemaining, rateLimitReset } = useAppStore()

  const [prompt, setPrompt] = useState("")
  const [title, setTitle] = useState("")
  const [selectedSource, setSelectedSource] = useState<string>("")
  const [branch, setBranch] = useState("main")
  const [branchMode, setBranchMode] = useState<"existing" | "new">("existing")
  const [newBranchName, setNewBranchName] = useState("")
  const [sourceFilter, setSourceFilter] = useState("")
  const [requireApproval, setRequireApproval] = useState(true)
  const [autoCreatePR, setAutoCreatePR] = useState(true)
  const [showErrors, setShowErrors] = useState(false)
  const titleInputId = "session-title"
  const titleErrorId = "session-title-error"
  const titleCountId = "session-title-count"
  const promptInputId = "session-prompt"
  const promptErrorId = "session-prompt-error"
  const promptCountId = "session-prompt-count"
  const sourceFilterInputId = "session-source-filter"
  const sourceErrorId = "session-source-error"
  const sourceFilterCountId = "session-source-filter-count"
  const branchExistingInputId = "session-existing-branch"
  const branchNewInputId = "session-new-branch"
  const branchErrorId = "session-branch-error"

  const sourcesQuery = useInfiniteQuery({
    queryKey: ["sources", sourceFilter],
    queryFn: ({ pageParam }) =>
      client?.listSources(20, sourceFilter, pageParam) ||
      Promise.resolve({ sources: [] }),
    getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
    enabled: !!client,
    initialPageParam: undefined as string | undefined,
  })

  const sources = sourcesQuery.data?.pages.flatMap((page) => page.sources || []) ?? []
  const sourcesLoading = sourcesQuery.isLoading
  const sourcesFetching = sourcesQuery.isFetching && !sourcesQuery.isFetchingNextPage
  const selectedSourceObj = sources.find((s) => s.name === selectedSource)
  const selectedSourceId = selectedSourceObj ? getSourceId(selectedSourceObj) : ""

  const { data: sourceDetails, isLoading: sourceLoading } = useQuery({
    queryKey: ["source", selectedSourceId],
    queryFn: () => client?.getSource(selectedSourceId) ?? Promise.resolve(null),
    enabled: !!client && !!selectedSourceId,
  })

  const selectedBranches = selectedSourceObj?.githubRepo?.branches ?? []
  const defaultBranch =
    sourceDetails?.githubRepo?.defaultBranch?.displayName ??
    selectedSourceObj?.githubRepo?.defaultBranch?.displayName
  const branchOptions = sourceDetails?.githubRepo?.branches ?? selectedBranches
  const branchCount = branchOptions.length
  const showBranchDisclosure = branchCount > 8
  const defaultBranchName = defaultBranch ?? ""
  const existingBranchNames = branchOptions.map((item) => item.displayName)

  const trimmedPrompt = prompt.trim()
  const trimmedTitle = title.trim()
  const trimmedNewBranch = newBranchName.trim()

  const getBranchValidation = () => {
    if (branchMode === "existing") {
      return branch || defaultBranchName
    }
    return trimmedNewBranch
  }
  const branchValidation = getBranchValidation()

  const validateBranchName = (value: string) => {
    if (!value) return "Enter a branch name."
    if (value.length > 64) return "Branch names must be 64 characters or fewer."
    if (value.startsWith("/") || value.endsWith("/")) {
      return "Branch names cannot start or end with a slash."
    }
    if (value.includes("..")) return "Branch names cannot include consecutive dots."
    if (/[~^:\s?*\[\]\\]/.test(value)) {
      return "Branch names cannot include spaces or ~ ^ : ? * [ ] \\ characters."
    }
    return ""
  }

  const getValidationErrors = () => {
    const errors: Record<string, string> = {}
    if (!trimmedTitle && title.length > 0) {
      errors.title = "Title cannot be only whitespace."
    } else if (trimmedTitle.length > 80) {
      errors.title = "Title must be 80 characters or fewer."
    }
    if (!trimmedPrompt) {
      errors.prompt = "Prompt is required."
    }
    if (!selectedSource) {
      errors.source = "Repository is required."
    }
    if (branchMode === "existing") {
      if (!branchValidation) {
        errors.branch = "Select a branch."
      }
    } else {
      const branchError = validateBranchName(trimmedNewBranch)
      if (branchError) {
        errors.branch = branchError
      } else if (
        existingBranchNames.some(
          (existing) => existing.toLowerCase() === trimmedNewBranch.toLowerCase()
        )
      ) {
        errors.branch = "Branch name already exists. Choose a new name."
      }
    }
    if (
      autoCreatePR &&
      branchMode === "existing" &&
      defaultBranchName &&
      branchValidation === defaultBranchName
    ) {
      errors.autoCreatePR =
        "Auto-create PR requires working on a non-default branch."
    }
    return errors
  }
  const validationErrors = getValidationErrors()

  const [cooldownExpired, setCooldownExpired] = useState(false);
  const [initialTime] = useState(() => Math.floor(Date.now() / 1000));

  const isRateLimitedData = rateLimitRemaining === 0 && rateLimitReset !== null && initialTime < rateLimitReset;

  // Need to ensure that if a new rate limit comes in, we clear the expired state.
  // Instead of an effect which causes linter errors, we derive state using the reset timestamp.
  const [lastReset, setLastReset] = useState(rateLimitReset);

  if (rateLimitReset !== lastReset) {
      setLastReset(rateLimitReset);
      setCooldownExpired(false);
  }

  const isCooldownActive = isRateLimitedData && !cooldownExpired;


  const isFormValid = Object.keys(validationErrors).length === 0

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!client || !selectedSource || !trimmedPrompt || !branchValidation) return
      return client.createSession({
        prompt: trimmedPrompt,
        title: trimmedTitle || undefined,
        sourceContext: {
          source: selectedSource,
          githubRepoContext: { startingBranch: branchValidation },
        },
        requirePlanApproval: requireApproval,
        automationMode: autoCreatePR ? "AUTO_CREATE_PR" : undefined,
      })
    },
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ["sessions"] })
      if (session) {
        router.push(`/sessions/${getSessionId(session)}`)
      }
    },
  })

  return (
    <div className="flex max-w-3xl flex-col gap-6 p-0">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/sessions" aria-label="Back to sessions">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Session</h1>
          <p className="text-muted-foreground mt-1">Create a new coding task for Jules</p>
        </div>
      </div>

      {/* Form */}
      <Card>
        <CardHeader>
          <CardTitle>Task Details</CardTitle>
          <CardDescription>Describe what you want Jules to do</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Title */}
          <div className="space-y-2">
            <label htmlFor={titleInputId} className="text-sm font-medium">Title (Optional)</label>
            <Input
              id={titleInputId}
              placeholder="e.g., Add unit tests for auth module"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-describedby={showErrors && validationErrors.title ? `${titleCountId} ${titleErrorId}` : titleCountId}
              className={showErrors && validationErrors.title ? "border-destructive" : ""}
            />
            {showErrors && validationErrors.title && (
              <p id={titleErrorId} className="text-xs text-destructive">{validationErrors.title}</p>
            )}
            <p id={titleCountId} className="text-xs text-muted-foreground text-right">
              {title.length} characters
            </p>
          </div>

          {/* Prompt */}
          <div className="space-y-2">
            <label htmlFor={promptInputId} className="text-sm font-medium">
              Prompt <span className="text-destructive">*</span>
            </label>
            <Textarea
              id={promptInputId}
              placeholder="Describe the task in detail. Be specific about what you want Jules to accomplish..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onBlur={() => setShowErrors(true)}
              className={`min-h-[150px] ${showErrors && validationErrors.prompt ? "border-destructive" : ""}`}
              aria-describedby={showErrors && validationErrors.prompt ? `${promptCountId} ${promptErrorId}` : promptCountId}
            />
            {showErrors && validationErrors.prompt && (
              <p id={promptErrorId} className="text-xs text-destructive">{validationErrors.prompt}</p>
            )}
            <p id={promptCountId} className="text-xs text-muted-foreground text-right">
              {prompt.length} characters
            </p>
          </div>

          {/* Quick Start Templates */}
          {templates.length > 0 && (
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="h-4 w-4 text-accent" />
                Quick Start Templates
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setPrompt(t.prompt)
                      if (!title) setTitle(t.name)
                    }}
                    className="group rounded-xl border bg-card p-4 text-left transition-all hover:bg-accent hover:shadow-md"
                  >
                    <h3 className="text-sm font-semibold transition-colors group-hover:text-primary">
                      {t.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {t.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Source Selection */}
          <div className="space-y-2">
            <label htmlFor={sourceFilterInputId} className="text-sm font-medium">
              Repository <span className="text-destructive">*</span>
            </label>
            <Input
              id={sourceFilterInputId}
              placeholder="Search repositories..."
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-describedby={showErrors && validationErrors.source ? `${sourceFilterCountId} ${sourceErrorId}` : sourceFilterCountId}
              className={showErrors && validationErrors.source ? "border-destructive" : ""}
            />
            <p id={sourceFilterCountId} className="text-xs text-muted-foreground text-right">
              {sourceFilter.length} characters
            </p>
            {sourcesLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Spinner className="h-4 w-4" />
                {sourcesFetching ? "Searching repositories..." : "Loading repositories..."}
              </div>
            ) : sources.length > 0 ? (
              <div className="grid max-h-[200px] grid-cols-1 gap-2 overflow-y-auto">
                {sources.map((source) => (
                  <button
                    key={source.name}
                    type="button"
                    onClick={() => {
                      setSelectedSource(source.name)
                      setBranch(source.githubRepo?.defaultBranch?.displayName || "main")
                      setBranchMode("existing")
                      setNewBranchName("")
                      setShowErrors(true)
                    }}
                    title={`Source: ${source.id || source.name}`}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-all ${
                      selectedSource === source.name
                        ? "border-primary bg-primary/10"
                        : "hover:bg-accent/50"
                    }`}
                  >
                    <Layers className="h-5 w-5 text-muted-foreground" />
                    <div className="flex-1 truncate">
                      <div className="font-medium">{source.name}</div>
                      {source.githubRepo?.owner && (
                        <div className="text-xs text-muted-foreground">
                          {source.githubRepo.owner}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
                {(sourcesQuery.hasNextPage || sourcesQuery.isFetchingNextPage) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 w-full text-muted-foreground"
                    onClick={() => sourcesQuery.fetchNextPage()}
                    disabled={sourcesQuery.isFetchingNextPage}
                  >
                    {sourcesQuery.isFetchingNextPage
                      ? "Loading more..."
                      : "Load more repositories"}
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-dashed bg-muted/20 p-4">
                <div>
                  <p className="text-sm font-medium">
                    {sourceFilter
                      ? "No repositories match your search."
                      : "No repositories connected yet."}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {sourceFilter
                      ? "Try a different search term or clear the filter."
                      : "Connect a repo in Jules settings to start a session."}
                  </p>
                </div>
                {sourceFilter ? (
                  <Button variant="outline" size="sm" onClick={() => setSourceFilter("")}>
                    Clear search
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/settings">Go to Settings</Link>
                  </Button>
                )}
              </div>
            )}
            {showErrors && validationErrors.source && (
              <p id={sourceErrorId} className="text-xs text-destructive">{validationErrors.source}</p>
            )}
          </div>

          {/* Source Details */}
          {selectedSourceObj && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Repository Details</p>
                  <p className="text-xs text-muted-foreground">
                    {sourceLoading ? "Loading repository data..." : "Fetched from Jules"}
                  </p>
                </div>
                <Link
                  href={`/sources/${selectedSourceId}`}
                  className="text-xs text-primary hover:underline"
                >
                  View full details
                </Link>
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
                  <span className="font-medium">{defaultBranch}</span>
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
          )}

          {/* Branching */}
          {selectedSourceObj && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Branching</p>
              <p className="text-xs text-muted-foreground">
                Choose an existing branch or create a new one for this session.
              </p>
              <div className="inline-flex rounded-lg border bg-muted/20 p-1">
                <button
                  type="button"
                  onClick={() => setBranchMode("existing")}
                  className={`rounded-md px-3 py-1.5 text-sm transition ${
                    branchMode === "existing"
                      ? "bg-primary/20 text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Existing branch
                </button>
                <button
                  type="button"
                  onClick={() => setBranchMode("new")}
                  className={`rounded-md px-3 py-1.5 text-sm transition ${
                    branchMode === "new"
                      ? "bg-primary/20 text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  New branch
                </button>
              </div>
              {branchMode === "existing" ? (
                <>
                  {(defaultBranch || branchCount > 0) && (
                    <p className="text-xs text-muted-foreground">
                      {defaultBranch
                        ? `Default: ${defaultBranch}`
                        : "Default branch unavailable"}
                      {branchCount > 0 ? ` • ${branchCount} branches` : ""}
                    </p>
                  )}
                  {showBranchDisclosure ? (
                    <details className="rounded-lg border bg-card">
                      <summary className="cursor-pointer select-none px-4 py-2 text-sm">
                        View branches
                      </summary>
                      <div className="p-3 pt-2">
                        <label htmlFor={branchExistingInputId} className="sr-only">Existing branch</label>
                        <select
                          id={branchExistingInputId}
                          value={branch}
                          onChange={(e) => setBranch(e.target.value)}
                          aria-describedby={showErrors && validationErrors.branch ? branchErrorId : undefined}
                          className="h-10 w-full rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          {branchOptions.map((b) => (
                            <option key={b.displayName} value={b.displayName}>
                              {b.displayName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </details>
                  ) : (
                    <>
                    <label htmlFor={branchExistingInputId} className="sr-only">Existing branch</label>
                    <select
                      id={branchExistingInputId}
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      aria-describedby={showErrors && validationErrors.branch ? branchErrorId : undefined}
                      className="h-10 w-full rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      {branchOptions.map((b) => (
                        <option key={b.displayName} value={b.displayName}>
                          {b.displayName}
                        </option>
                      ))}
                    </select>
                    </>
                  )}
                  {showErrors && validationErrors.branch && (
                    <p id={branchErrorId} className="text-xs text-destructive">{validationErrors.branch}</p>
                  )}
                </>
              ) : (
                <div className="space-y-2">
                  <label htmlFor={branchNewInputId} className="text-sm font-medium">New branch name</label>
                  <Input
                    id={branchNewInputId}
                    placeholder="e.g., jules/new-feature"
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    onBlur={() => setShowErrors(true)}
                    aria-describedby={showErrors && validationErrors.branch ? branchErrorId : undefined}
                    className={showErrors && validationErrors.branch ? "border-destructive" : ""}
                  />
                  {showErrors && validationErrors.branch && (
                    <p id={branchErrorId} className="text-xs text-destructive">{validationErrors.branch}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    New branches are created from the default branch.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Workflow Configuration */}
          <div className="space-y-3">
            <p className="text-sm font-medium">Workflow Settings</p>
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="h-4 w-4 rounded border-input bg-background"
              />
              <span className="text-sm text-muted-foreground">
                Require plan approval before execution
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={autoCreatePR}
                onChange={(e) => setAutoCreatePR(e.target.checked)}
                className="h-4 w-4 rounded border-input bg-background"
              />
              <span className="text-sm text-muted-foreground">
                Automatically create pull request
              </span>
            </label>
            {showErrors && validationErrors.autoCreatePR && (
              <p className="text-xs text-destructive">{validationErrors.autoCreatePR}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex flex-col items-end gap-2">
        <div className="flex gap-3">
          <Button variant="outline" asChild>
            <Link href="/sessions">Cancel</Link>
          </Button>
          <Button
            onClick={() => {
              setShowErrors(true)
              if (!isFormValid) return
              createMutation.mutate()
            }}
            disabled={createMutation.isPending || (showErrors && !isFormValid) || isCooldownActive}
            size="lg"
          >
            {createMutation.isPending ? (
              <>
                <Spinner className="mr-2 h-4 w-4" />
                Creating...
              </>
            ) : (
              <>
                <Play className="mr-2 h-5 w-5" />
                Start Session
              </>
            )}
          </Button>
        </div>
        {isCooldownActive && rateLimitReset !== null && (
          <RateLimitCooldown resetTime={rateLimitReset} onExpire={() => {
              setCooldownExpired(true);
              useAppStore.getState().setRateLimit(1, 0);
          }} />
        )}
      </div>
    </div>
  )
}
