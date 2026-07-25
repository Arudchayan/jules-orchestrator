import { expect, test } from "@playwright/test"

test.describe("feature flag matrix", () => {
  test("analytics remains reachable while M2/M3 surfaces are disabled", async ({ page }) => {
    await page.route("**/api/analytics/summary", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          configured: false,
          generatedAt: "2026-07-25T06:00:00.000Z",
          metrics: {
            totalSessions: 0,
            mttuMinutes: 0,
            unblockRate: 0,
            failureMix: { total: 0, categories: {} },
            failureSpike: { isSpike: false, baseline: 0, latest: 0, threshold: 2 },
            quotaForecast: {
              totalLimit: 0,
              remaining: 0,
              allowedPerDay: 0,
              percentUsed: 0,
              isOverLimit: false,
            },
            repoCohorts: [],
            prMergeLag: { count: 0, averageHours: 0 },
            workflowHealth: {
              totalRuns: 0,
              running: 0,
              completed: 0,
              failed: 0,
              cancelled: 0,
              successRate: 0,
            },
            webhookVolume: { totalEvents: 0, totalInvocations: 0, received: 0, failed: 0 },
            promptFailureInsights: [
              { bucket: "short", total: 0, failed: 0, failureRate: 0 },
              { bucket: "medium", total: 0, failed: 0, failureRate: 0 },
              { bucket: "long", total: 0, failed: 0, failureRate: 0 },
            ],
            syncLagSlo: { lagSeconds: null, targetSeconds: 900, isBreached: false, lastError: null },
          },
        }),
      })
    })

    await page.goto("/analytics", { waitUntil: "domcontentloaded" })

    await expect(page.getByRole("heading", { name: "Analytics" })).toBeVisible()
    await expect(page.getByText("MTTU")).toBeVisible()
    await expect(page.getByText("Workflow health")).toBeVisible()
  })
})
