import { DynamicAreaChart } from "@/components/charts/area-chart"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

import type { RepoHealthDetail } from "./health-types"

type HistoryPoint = RepoHealthDetail["history"][number]

export function HealthHistoryChartCard({ history }: { history: HistoryPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Health History</CardTitle>
        <CardDescription>Score over the last 30 days</CardDescription>
      </CardHeader>
      <CardContent className="h-[300px] min-w-0">
        <DynamicAreaChart
          data={history}
          dataKey="score"
          xAxisKey="date"
          stroke="hsl(var(--primary))"
          fill="hsl(var(--primary))"
        />
      </CardContent>
    </Card>
  )
}
