import { render, screen, waitFor } from "@testing-library/react"
import type React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import AnalyticsPage from "./page"

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

describe("AnalyticsPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("loads and renders analytics summary metrics", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        configured: true,
        generatedAt: "2026-07-25T06:00:00.000Z",
        metrics: {
          totalSessions: 12,
          mttuMinutes: 60,
          unblockRate: 0.75,
          failureMix: {
            total: 3,
            categories: { deps: 2, tests: 1 },
          },
          quotaForecast: {
            totalLimit: 50,
            remaining: 20,
            allowedPerDay: 4,
            percentUsed: 60,
            isOverLimit: false,
          },
          failureSpike: {
            isSpike: false,
            baseline: 1,
            latest: 1,
            threshold: 2,
          },
        },
      }),
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<AnalyticsPage />)

    expect(screen.getByRole("heading", { name: "Analytics" })).toBeInTheDocument()
    expect(await screen.findByText("60 min")).toBeInTheDocument()
    expect(screen.getByText("75%")).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument()
    expect(screen.getByText("deps: 2")).toBeInTheDocument()
    expect(screen.getByText("Ranking debug")).toBeInTheDocument()
    expect(screen.getByText(/needsYou/i)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /export csv/i })).toHaveAttribute(
      "href",
      "/api/analytics/export",
    )
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/analytics/summary", { cache: "no-store" })
    })
  })
})
