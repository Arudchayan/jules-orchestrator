"use client"

import { ArrowLeft } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"

import { Button } from "@/components/ui/button"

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

  const { data: overview, isLoading } = useHealthOverviewQuery(!owner || !repo)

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
