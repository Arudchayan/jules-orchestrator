export interface RepoSummary {
  owner: string
  name: string
  latestScore: number | null
  lastMeasured: string
}

export interface HealthOverviewResponse {
  repos: RepoSummary[]
}

export interface RepoHealthDetail {
  repo: string
  branch: string
  latest: {
    score: number
    testCoverage: number
    lintErrors: number
    typeErrors: number
    trend: "improving" | "stable" | "declining"
    measuredAt: string
  } | null
  history: Array<{
    date: string
    score: number
    breakdown: {
      codeQuality: number
      testCoverage: number
    }
  }>
  degradation: {
    degraded: boolean
    scoreDrop: number
    issues: Array<{
      severity: "critical" | "warning" | "info"
      category: string
      message: string
      suggestion?: string
    }>
  } | null
}

export interface CustomMetricDefinition {
  id: string
  name: string
  key: string
  type: string
  unit: string
  aggregation: string
  description: string
}

export type SearchableRepo = RepoSummary & { _searchIndex: string }
