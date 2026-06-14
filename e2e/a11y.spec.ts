import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["/", "/settings", "/workflows", "/integrations", "/sessions"] as const;

for (const path of PAGES) {
  test(`a11y: ${path} has no serious/critical violations (chromium only)`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Run a11y gate on chromium only.");

    await page.goto(path);
    await page.waitForLoadState("networkidle");

    const results = await new AxeBuilder({ page }).analyze();
    const violations = results.violations.filter((v) =>
      v.impact === "serious" || v.impact === "critical"
    );

    expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  });
}

