import { Activity, TrendingDown, TrendingUp } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function HealthScoreCard({
  score,
  trend,
  label = "Health Score",
}: {
  score: number
  trend?: string
  label?: string
}) {
  const getColor = (s: number) => {
    if (s >= 80) return "text-primary"
    if (s >= 60) return "text-accent"
    return "text-destructive"
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className={`text-3xl font-bold ${getColor(score)}`}>{score}</div>
          {trend && (
            <div
              className={`flex items-center text-sm ${
                trend === "improving"
                  ? "text-primary"
                  : trend === "declining"
                    ? "text-destructive"
                    : "text-muted-foreground"
              }`}
            >
              {trend === "improving" ? (
                <TrendingUp className="mr-1 h-4 w-4" />
              ) : trend === "declining" ? (
                <TrendingDown className="mr-1 h-4 w-4" />
              ) : (
                <Activity className="mr-1 h-4 w-4" />
              )}
              {trend.charAt(0).toUpperCase() + trend.slice(1)}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
