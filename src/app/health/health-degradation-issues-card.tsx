import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldAlert,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

import type { RepoHealthDetail } from "./health-types"

type Degradation = NonNullable<RepoHealthDetail["degradation"]>

export function HealthDegradationIssuesCard({
  degradation,
}: {
  degradation: Degradation | null | undefined
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Issues</CardTitle>
        <CardDescription>Detected degradation and suggestions</CardDescription>
      </CardHeader>
      <CardContent>
        {degradation?.issues && degradation.issues.length > 0 ? (
          <div className="space-y-4">
            {degradation.issues.map((issue, i) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-lg border bg-muted/50 p-3"
              >
                {issue.severity === "critical" ? (
                  <ShieldAlert className="mt-0.5 h-5 w-5 text-destructive" />
                ) : issue.severity === "warning" ? (
                  <AlertTriangle className="mt-0.5 h-5 w-5 text-accent" />
                ) : (
                  <FileText className="mt-0.5 h-5 w-5 text-primary" />
                )}
                <div>
                  <p className="text-sm font-medium">{issue.message}</p>
                  {issue.suggestion && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Tip: {issue.suggestion}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-[200px] flex-col items-center justify-center text-muted-foreground">
            <CheckCircle2 className="mb-2 h-12 w-12 text-primary opacity-20" />
            <p>No major issues detected</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
