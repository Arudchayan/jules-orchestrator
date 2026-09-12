import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const EMPTY_JULES_CATALOG = { sessions: [], nextPageToken: undefined };

async function mockEmptyJulesCatalog(page: Page) {
  await page.route("**/api/inbox/cards", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        configured: false,
        snapshotAvailable: false,
        cards: [],
      }),
    });
  });
  await page.route("https://jules.googleapis.com/v1alpha/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(EMPTY_JULES_CATALOG),
    });
  });
}

async function seedApiKey(context: BrowserContext, baseURL: string | undefined) {
  await context.addCookies([
    {
      name: "jules_api_key",
      value: "e2e-placeholder-key",
      url: baseURL ?? "http://127.0.0.1:3100",
      sameSite: "Strict",
    },
  ]);
}

async function expectPrimaryLandmarks(page: Page) {
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
}

async function expectNoSeriousA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const violations = results.violations.filter((violation) =>
    violation.impact === "serious" || violation.impact === "critical"
  );

  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

test.describe("Inbox and setup baseline", () => {
  test.beforeEach(async ({ context, page }) => {
    await context.clearCookies();
    await mockEmptyJulesCatalog(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
  });

  test("setup page loads with configuration form or configured-key state", async ({ page }) => {
    await page.goto("/setup", { waitUntil: "domcontentloaded" });

    await expectPrimaryLandmarks(page);
    await expect(page.getByRole("heading", { name: "Setup" })).toBeVisible();
    await expect(page.getByText("Connect Jules").first()).toBeVisible();
    await expect(
      page
        .getByLabel("Jules API key")
        .or(page.getByText("Jules API key configured"))
    ).toBeVisible();
  });

  test("inbox page loads with an empty Jules catalog", async ({ baseURL, context, page }) => {
    await seedApiKey(context, baseURL);

    await page.goto("/inbox", { waitUntil: "domcontentloaded" });

    await expectPrimaryLandmarks(page);
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
    await expect(page.getByText("Inbox is clear").or(page.getByText("No Jules sessions yet"))).toBeVisible();
  });

  test("default route redirects to inbox", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/inbox(?:\?|$)/);
    await expectPrimaryLandmarks(page);
    await expect(
      page
        .getByRole("heading", { name: "Inbox" })
        .or(page.getByRole("heading", { name: "Connect Jules to open Inbox" }))
    ).toBeVisible();
  });

  test("dashboard route still renders chart cards", async ({ baseURL, context, page }) => {
    await seedApiKey(context, baseURL);

    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });

    await expectPrimaryLandmarks(page);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Sessions this week")).toBeVisible();
    await expect(page.getByText("Status distribution")).toBeVisible();
  });

  test("setup and inbox have no serious or critical a11y violations", async ({
    baseURL,
    browserName,
    page,
  }) => {
    test.skip(browserName !== "chromium", "Run a11y gate on chromium only.");

    await page.goto("/setup", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Setup" })).toBeVisible();
    await expectNoSeriousA11yViolations(page);

    await seedApiKey(page.context(), baseURL);
    await page.goto("/inbox", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });
});
