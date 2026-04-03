import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"

import { HealthDegradationIssuesCard } from "./health-degradation-issues-card"
import { HealthHistoryChartCard } from "./health-history-chart-card"
import { useRepoHealthDetailQuery } from "./health-queries"
import { HealthScoreCard } from "./health-score-card"

export function RepoHealthDetail({ owner, repo }: { owner: string; repo: string }) {
  const { data, isLoading, error } = useRepoHealthDetailQuery(owner, repo)

  if (isLoading)
    return (
      <div className="flex justify-center p-8">
        <Spinner />
      </div>
    )
  if (error) return <div className="p-8 text-destructive">Error loading health data</div>
  if (!data || !data.latest)
    return <div className="p-8">No health data available for this repository.</div>

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <HealthScoreCard score={data.latest.score} trend={data.latest.trend} />

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Test Coverage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.latest.testCoverage}%</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Lint Errors
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-accent">{data.latest.lintErrors}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Type Errors
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">{data.latest.typeErrors}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
        <HealthHistoryChartCard history={data.history} />
        <HealthDegradationIssuesCard degradation={data.degradation} />
      </div>
    </div>
  )
}
