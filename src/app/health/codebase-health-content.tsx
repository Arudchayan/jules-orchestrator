"use client"

import { ArrowLeft } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import { CustomMetricsCard } from "./custom-metrics-card"
import { HealthOverviewRepoSection } from "./health-overview-repo-section"
import { useHealthOverviewQuery } from "./health-queries"
import { RepoHealthDetail } from "./repo-health-detail"
import { useFilteredHealthRepos } from "./use-repo-list-filter"

export function CodebaseHealthContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")

  const owner = searchParams.get("owner")
  const repo = searchParams.get("repo")

  const {
    data: overview,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useHealthOverviewQuery(!owner || !repo)

  const filteredRepos = useFilteredHealthRepos(overview?.repos, searchQuery)

  if (owner && repo) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/health")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {owner}/{repo}
            </h1>
            <p className="text-sm text-muted-foreground">Metrics and trends</p>
          </div>
        </div>
        <RepoHealthDetail owner={owner} repo={repo} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Codebase Health</h1>
        <p className="mt-1 text-sm text-muted-foreground">Repo quality signals</p>
      </div>

      <CustomMetricsCard />

      {isError && (
        <Card className="border-destructive/50 bg-destructive/10" role="alert">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-destructive">
              {error instanceof Error ? error.message : "Failed to load health overview"}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <HealthOverviewRepoSection
        isLoading={isLoading}
        overview={overview}
        filteredRepos={filteredRepos}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectRepo={(o, n) => router.push(`/health?owner=${o}&repo=${n}`)}
      />
    </div>
  )
}
