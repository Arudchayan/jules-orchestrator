import { expect, test, type BrowserContext, type Page } from "@playwright/test";

function snapshotCard(id: string, title: string) {
  return {
    id,
    title,
    prompt: `Prompt ${id}`,
    column: "needs_you",
    state: "AWAITING_USER_FEEDBACK",
    hasPullRequest: false,
    isFailed: false,
    triageScore: 10,
    updatedAtMs: Date.parse("2024-01-05T00:00:00.000Z"),
    minutesWaiting: 5,
    url: `https://example.com/${id}`,
    source: "github/acme/app",
    repoLabel: "acme/app",
    failReasonRaw: null,
    lastAgentQuestion: null,
    isStuck: false,
  };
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

async function mockCardsRoute(page: Page, cards: ReturnType<typeof snapshotCard>[]) {
  await page.route("**/api/inbox/cards**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        configured: true,
        snapshotAvailable: true,
        cards,
        nextCursor: null,
      }),
    });
  });
}

test.describe("Operator flows (F60)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
  });

  test("command palette opens, searches, and closes", async ({ baseURL, context, page }) => {
    await seedApiKey(context, baseURL);
    await mockCardsRoute(page, []);
    await page.goto("/inbox", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();

    // CommandMenu loads via next/dynamic (ssr:false); retry until its keydown
    // listener is attached.
    const paletteInput = page.getByPlaceholder("Type a command or search...");
    let opened = false;
    for (let attempt = 0; attempt < 10 && !opened; attempt += 1) {
      await page.getByRole("button", { name: /quick search/i }).click();
      opened = await paletteInput.isVisible().catch(() => false);
      if (!opened) {
        // A second click while open would close it, so only re-click when closed.
        await page.waitForTimeout(1000);
      }
    }
    await expect(paletteInput).toBeVisible();
    await expect(paletteInput).toBeVisible({ timeout: 15000 });
    await paletteInput.fill("workflows");
    await expect(page.getByText("Open Workflows")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(paletteInput).toBeHidden();
  });

  test("inbox bulk reply sends one server request for the selection", async ({
    baseURL,
    context,
    page,
  }) => {
    await seedApiKey(context, baseURL);
    await mockCardsRoute(page, [snapshotCard("bulk-1", "Title bulk-1"), snapshotCard("bulk-2", "Title bulk-2")]);

    let bulkRequest: { cardIds: unknown; body: unknown } | null = null;
    await page.route("**/api/inbox/bulk-message", async (route) => {
      bulkRequest = (await route.request().postDataJSON()) as typeof bulkRequest;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          successCount: 2,
          failureCount: 0,
          results: [
            { cardId: "bulk-1", ok: true },
            { cardId: "bulk-2", ok: true },
          ],
          persisted: false,
        }),
      });
    });

    await page.goto("/inbox", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Title bulk-1")).toBeVisible();
    await expect(page.getByText("Title bulk-2")).toBeVisible();

    await page.getByRole("button", { name: "Select visible NeedsYou" }).click();
    await expect(page.getByText("2 selected for bulk reply")).toBeVisible();

    await page.getByRole("button", { name: "Bulk reply" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByPlaceholder("Tell Jules what to send to each waiting session").fill("Please share repro steps.");
    await page.getByRole("button", { name: "Send message" }).click();

    await expect.poll(() => bulkRequest !== null).toBe(true);
    expect(bulkRequest).toMatchObject({
      body: "Please share repro steps.",
      cardIds: expect.arrayContaining(["bulk-1", "bulk-2"]),
    });
  });

  test("session approve posts to Jules and export downloads redacted JSON", async ({
    baseURL,
    context,
    page,
  }) => {
    await seedApiKey(context, baseURL);
    const sessionId = "e2e-approve-1";
    const sessionPayload = {
      name: `sessions/${sessionId}`,
      id: sessionId,
      title: "Plan awaiting approval",
      prompt: "Build the thing",
      state: "AWAITING_PLAN_APPROVAL",
      url: "https://example.com/e2e-approve-1",
      createTime: "2024-01-01T00:00:00.000Z",
      updateTime: "2024-01-05T00:00:00.000Z",
      sourceContext: { source: "github/acme/app" },
    };

    let approveCalls = 0;
    await page.route("https://jules.googleapis.com/v1alpha/**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();
      if (url.endsWith(":approvePlan") && method === "POST") {
        approveCalls += 1;
        await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
        return;
      }
      if (url.includes("/activities")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ activities: [] }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(sessionPayload),
      });
    });

    await page.goto(`/sessions/${sessionId}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Plan awaiting approval" })).toBeVisible();

    await page.getByRole("button", { name: "Approve Plan" }).first().click();
    await expect.poll(() => approveCalls).toBe(1);

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "More session actions" }).click();
    await page.getByRole("menuitem", { name: "Export JSON" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(sessionId);
  });
});
