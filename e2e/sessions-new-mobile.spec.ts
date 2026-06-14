import { test, expect } from "@playwright/test";

test.describe("Sessions / new mobile actions", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const key = "__e2e_sessions_new_layout__";
      if (sessionStorage.getItem(key) === "1") return;
      localStorage.clear();
      localStorage.setItem("onboarding.sessions.v1", "completed");
      sessionStorage.setItem(key, "1");
    });
  });

  test("Start Session control clears fixed bottom nav", async ({ page }) => {
    await page.goto("/sessions/new", { waitUntil: "networkidle" });
    const start = page.getByRole("button", { name: /start session/i });
    await start.scrollIntoViewIfNeeded();
    const submitBox = await start.boundingBox();
    const nav = page.locator("nav.fixed.bottom-0").first();
    await expect(nav).toBeVisible();
    const navBox = await nav.boundingBox();
    expect(submitBox).toBeTruthy();
    expect(navBox).toBeTruthy();
    if (!submitBox || !navBox) return;
    expect(submitBox.y + submitBox.height).toBeLessThanOrEqual(navBox.y + 2);
  });
});
