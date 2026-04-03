import { useState } from "react"

import type { CustomMetricDefinition } from "./health-types"

function toMetricKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\./, "")
    .replace(/\.$/, "")
}

export function useCustomMetricsForm() {
  const [customMetrics, setCustomMetrics] = useState<CustomMetricDefinition[]>([])
  const [metricName, setMetricName] = useState("")
  const [metricKey, setMetricKey] = useState("")
  const [metricType, setMetricType] = useState("number")
  const [metricUnit, setMetricUnit] = useState("")
  const [metricAggregation, setMetricAggregation] = useState("latest")
  const [metricDescription, setMetricDescription] = useState("")
  const [keyTouched, setKeyTouched] = useState(false)

  const resetMetricForm = () => {
    setMetricName("")
    setMetricKey("")
    setMetricType("number")
    setMetricUnit("")
    setMetricAggregation("latest")
    setMetricDescription("")
    setKeyTouched(false)
  }

  const handleAddMetric = () => {
    if (!metricName.trim() || !metricKey.trim()) return
    const newMetric: CustomMetricDefinition = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `metric-${Date.now()}`,
      name: metricName.trim(),
      key: metricKey.trim(),
      type: metricType,
      unit: metricUnit.trim() || "unitless",
      aggregation: metricAggregation,
      description: metricDescription.trim(),
    }
    setCustomMetrics((prev) => [newMetric, ...prev])
    resetMetricForm()
  }

  const onMetricNameChange = (value: string) => {
    setMetricName(value)
    if (!keyTouched) {
      setMetricKey(toMetricKey(value))
    }
  }

  return {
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
  }
}
