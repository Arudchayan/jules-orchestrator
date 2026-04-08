import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

import { useCustomMetricsForm } from "./use-custom-metrics-form"

export function CustomMetricsCard() {
  const {
    customMetrics,
    metricName,
    metricKey,
    metricType,
    metricUnit,
    metricAggregation,
    metricDescription,
    setMetricType,
    setMetricUnit,
    setMetricAggregation,
    setMetricDescription,
    onMetricNameChange,
    setMetricKey,
    setKeyTouched,
    resetMetricForm,
    handleAddMetric,
  } = useCustomMetricsForm()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Custom Metric Definitions</CardTitle>
        <CardDescription>Optional CI metrics alongside built-in signals.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 md:grid-cols-2 md:gap-4">
          <div className="space-y-2">
            <Label htmlFor="metric-name">Metric name</Label>
            <Input
              id="metric-name"
              placeholder="Deployment lead time"
              value={metricName}
              onChange={(event) => onMetricNameChange(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="metric-key">Metric key</Label>
            <Input
              id="metric-key"
              placeholder="deploy.lead_time"
              value={metricKey}
              onChange={(event) => {
                setMetricKey(event.target.value)
                setKeyTouched(true)
              }}
            />
            <p className="text-xs text-muted-foreground">
              Use dot-notation keys to map to values in your CI payload.
            </p>
          </div>
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={metricType} onValueChange={setMetricType}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="number">Number</SelectItem>
                <SelectItem value="percentage">Percentage</SelectItem>
                <SelectItem value="duration">Duration</SelectItem>
                <SelectItem value="count">Count</SelectItem>
                <SelectItem value="score">Score</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="metric-unit">Unit</Label>
            <Input
              id="metric-unit"
              placeholder="minutes, %, ms"
              value={metricUnit}
              onChange={(event) => setMetricUnit(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Aggregation</Label>
            <Select value={metricAggregation} onValueChange={setMetricAggregation}>
              <SelectTrigger>
                <SelectValue placeholder="Select aggregation" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="latest">Latest</SelectItem>
                <SelectItem value="average">Average</SelectItem>
                <SelectItem value="p95">P95</SelectItem>
                <SelectItem value="sum">Sum</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="metric-description">Description</Label>
            <Textarea
              id="metric-description"
              placeholder="Explain what this metric represents and how it is calculated."
              value={metricDescription}
              onChange={(event) => setMetricDescription(event.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={handleAddMetric} disabled={!metricName.trim() || !metricKey.trim()}>
            Add metric definition
          </Button>
          <Button variant="outline" onClick={resetMetricForm}>
            Reset
          </Button>
        </div>
        {customMetrics.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
            No custom metrics defined yet. Add your first metric to start tracking it in health
            payloads.
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric</TableHead>
                  <TableHead>Key</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Aggregation</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customMetrics.map((metric) => (
                  <TableRow key={metric.id}>
                    <TableCell className="font-medium">{metric.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {metric.key}
                    </TableCell>
                    <TableCell>{metric.type}</TableCell>
                    <TableCell>{metric.aggregation}</TableCell>
                    <TableCell>{metric.unit}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {metric.description || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
