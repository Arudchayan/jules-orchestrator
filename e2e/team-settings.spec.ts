import { expect, test, type Page } from "@playwright/test";

async function mockTeamApis(page: Page) {
  let teams: { id: string; name: string; slug: string; role: "admin" }[] = [];
  const membersByTeam = new Map<string, { id: string; role: "operator"; createdAt: string; user: { id: string; email: string; name: string | null } }[]>();

  await page.route("**/api/teams", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ teams }),
      });
      return;
    }

    if (request.method() === "POST") {
      const body = request.postDataJSON() as { name: string; slug: string };
      const team = { id: "team-1", name: body.name, slug: body.slug, role: "admin" as const };
      teams = [team, ...teams];
      membersByTeam.set(team.id, []);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ team }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/teams/*/members", async (route) => {
    const request = route.request();
    const teamId = new URL(request.url()).pathname.split("/").at(-2) ?? "team-1";

    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ members: membersByTeam.get(teamId) ?? [] }),
      });
      return;
    }

    if (request.method() === "PATCH") {
      const body = request.postDataJSON() as { email: string; role?: "operator" };
      const member = {
        id: `member-${body.email}`,
        role: body.role ?? "operator",
        createdAt: "2026-01-01T00:00:00.000Z",
        user: { id: `user-${body.email}`, email: body.email, name: null },
      };
      membersByTeam.set(teamId, [member, ...(membersByTeam.get(teamId) ?? [])]);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ member }),
      });
      return;
    }

    await route.continue();
  });
}

test.describe("Team settings", () => {
  test("creates a team and adds a member by email", async ({ page }) => {
    await mockTeamApis(page);

    await page.goto("/settings/team", { waitUntil: "domcontentloaded" });

    await page.getByLabel("Team name").fill("Acme Ops");
    await page.getByLabel("Team slug").fill("acme-ops");
    await page.getByRole("button", { name: "Create" }).click();

    await expect(page.getByText("Acme Ops")).toBeVisible();

    await page.getByLabel("Member email for Acme Ops").fill("teammate@example.com");
    await page.getByRole("button", { name: "Add member" }).click();

    await expect(page.getByText("teammate@example.com")).toBeVisible();
  });
});
