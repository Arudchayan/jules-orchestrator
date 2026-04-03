import { Activity } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"

export function HealthOverviewEmpty() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center p-12 text-center">
        <div className="mb-4 rounded-full bg-muted p-4">
          <Activity className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-medium">No Health Data Available</h3>
        <p className="mb-6 mt-2 max-w-sm text-muted-foreground">
          Configure your CI pipeline to send health metrics to the API to see data here.
        </p>
        <div className="rounded-md bg-muted p-4 text-left font-mono text-xs text-muted-foreground">
          POST /api/health
          <br />
          {"{"}
          <br />
          &nbsp;&nbsp;&quot;repoOwner&quot;: &quot;...&quot;,
          <br />
          &nbsp;&nbsp;&quot;repoName&quot;: &quot;...&quot;,
          <br />
          &nbsp;&nbsp;&quot;metrics&quot;: {"{ ... }"}
          <br />
          {"}"}
        </div>
      </CardContent>
    </Card>
  )
}
