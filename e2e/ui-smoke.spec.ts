import { test, expect, type Page } from "@playwright/test";

const ROUTES = [
  "/",
  "/sessions",
  "/sessions/new",
  "/workflows",
  "/scheduler",
  "/settings",
  "/memory",
] as const;

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    return {
      docClient: doc.clientWidth,
      docScroll: doc.scrollWidth,
      bodyClient: body?.clientWidth ?? 0,
      bodyScroll: body?.scrollWidth ?? 0,
    };
  });

  // Allow a tiny tolerance for fractional layout.
  expect(overflow.docScroll).toBeLessThanOrEqual(overflow.docClient + 2);
  expect(overflow.bodyScroll).toBeLessThanOrEqual(overflow.bodyClient + 2);
}

test.describe("UI smoke (mobile)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    await page.addInitScript(() => {
      const key = "__e2e_storage_cleared__";
      if (sessionStorage.getItem(key) === "1") return;
      localStorage.clear();
      localStorage.setItem("onboarding.sessions.v1", "completed");
      sessionStorage.setItem(key, "1");
    });
  });

  for (const route of ROUTES) {
    test(`no horizontal overflow: ${route}`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expectNoHorizontalOverflow(page);
    });
  }
});
