import { test, expect } from "@playwright/test";

/**
 * Walks main app surfaces (auth bypass + cleared localStorage) and checks:
 * - No uncaught page errors
 * - At least one Core Web Vitals sample is reported in dev (console + window buffer)
 *
 * Playwright webServer runs `next dev`, so `WebVitalsReporter` is active.
 */
const PRIMARY_ROUTES = [
  "/",
  "/sessions",
  "/sessions/new",
  "/workflows",
  "/scheduler",
  "/settings",
  "/templates",
  "/integrations",
  "/activity",
  "/audit",
  "/search",
  "/runbooks",
  "/skills",
  "/health",
  "/analytics",
] as const;

test.describe("User flows + web vitals (desktop)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.addInitScript(() => {
      const key = "__e2e_storage_cleared__";
      if (sessionStorage.getItem(key) === "1") return;
      localStorage.clear();
      localStorage.setItem("onboarding.sessions.v1", "completed");
      sessionStorage.setItem(key, "1");
    });
  });

  test("primary routes load without page errors; vitals captured", async ({ page }) => {
    const vitalsLog: string[] = [];
    page.on("console", (msg) => {
      const text = msg.text();
      if (text.includes("[web-vitals]")) vitalsLog.push(text);
    });

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    for (const route of PRIMARY_ROUTES) {
      // Avoid `networkidle` here: Next dev keeps the HMR websocket open, so idle may never occur.
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("body")).toBeVisible();
    }

    expect(pageErrors, `page errors:\n${pageErrors.join("\n")}`).toEqual([]);

    await expect
      .poll(
        async () => {
          const buf = await page.evaluate(() => window.__JO_WEB_VITALS__?.length ?? 0);
          return buf + vitalsLog.length;
        },
        { timeout: 15_000, message: "Core Web Vitals should report in dev (console or __JO_WEB_VITALS__)" },
      )
      .toBeGreaterThan(0);

    const buffer = await page.evaluate(() => window.__JO_WEB_VITALS__ ?? []);
    for (const row of buffer) {
      expect(row).toMatchObject({
        name: expect.any(String),
        value: expect.any(Number),
        id: expect.any(String),
      });
    }
  });
});
