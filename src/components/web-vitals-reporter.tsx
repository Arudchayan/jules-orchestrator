"use client"

import { useReportWebVitals } from "next/web-vitals"

type VitalsSample = {
  name: string
  value: number
  id: string
  rating?: string
  navigationType?: string
}

declare global {
  interface Window {
    __JO_WEB_VITALS__?: VitalsSample[]
  }
}

/**
 * Logs Core Web Vitals in development and keeps a small ring buffer on `window.__JO_WEB_VITALS__`
 * for manual checks (DevTools, E2E, or Cursor browser tooling).
 */
export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    const sample: VitalsSample = {
      name: metric.name,
      value: metric.value,
      id: metric.id,
      rating: "rating" in metric ? String(metric.rating) : undefined,
      navigationType:
        "navigationType" in metric && metric.navigationType
          ? String(metric.navigationType)
          : undefined,
    }

    if (typeof window !== "undefined") {
      window.__JO_WEB_VITALS__ = window.__JO_WEB_VITALS__ ?? []
      window.__JO_WEB_VITALS__.push(sample)
      if (window.__JO_WEB_VITALS__.length > 200) {
        window.__JO_WEB_VITALS__.splice(0, window.__JO_WEB_VITALS__.length - 200)
      }
    }

    // eslint-disable-next-line n/no-process-env
    if (process.env.NODE_ENV === "development") {
      console.info(`[web-vitals] ${JSON.stringify(sample)}`)
    }
  })

  return null
}
