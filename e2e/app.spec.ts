import { test, expect } from "@playwright/test";

test.describe("Jules Orchestrator", () => {
    test.beforeEach(async ({ page }) => {
        // Clear persisted state once per test (not on every navigation).
        // Playwright `addInitScript` runs before each new document, so we guard with sessionStorage.
        await page.addInitScript(() => {
            const key = "__e2e_storage_cleared__";
            if (sessionStorage.getItem(key) === "1") return;
            localStorage.clear();
            sessionStorage.setItem(key, "1");
        });
    });

    test.describe("Dashboard", () => {
        test("shows API key required state when no key configured", async ({ page }) => {
            await page.goto("/");

            await expect(page.getByText("Connect your Jules account")).toBeVisible();
            await expect(page.getByRole("link", { name: "Configure API Key" })).toBeVisible();
        });

        test("navigates to settings when configure button clicked", async ({ page }) => {
            await page.goto("/");

            await Promise.all([
                page.waitForURL("**/settings"),
                page.getByRole("link", { name: "Configure API Key" }).click(),
            ]);
        });
    });

    test.describe("Settings", () => {
        test("shows API key input when no key configured", async ({ page }) => {
            await page.goto("/settings");

            await expect(page.getByPlaceholder("Enter your Jules API key...")).toBeVisible();
            await expect(page.getByText("Save API Key")).toBeVisible();
        });

        test("shows theme selection", async ({ page }) => {
            await page.goto("/settings");

            await expect(page.getByText("Appearance")).toBeVisible();
            await expect(page.getByRole("radio", { name: "Dark" })).toBeVisible();
            await expect(page.getByRole("radio", { name: "Light" })).toBeVisible();
            await expect(page.getByRole("radio", { name: "System" })).toBeVisible();
        });

        test("can change theme", async ({ page }) => {
            await page.goto("/settings");

            // Click on light theme
            await page.getByRole("radio", { name: "Light" }).click();

            // Verify the html element has the light class
            const html = page.locator("html");
            await expect(html).toHaveClass(/light/);
        });

        test("shows danger zone", async ({ page }) => {
            await page.goto("/settings");

            await expect(page.getByText("Danger Zone")).toBeVisible();
            await expect(page.getByText("Clear All Data")).toBeVisible();
        });
    });

    test.describe("Navigation", () => {
        test("sidebar is visible on desktop", async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 720 });
            await page.goto("/");

            await expect(page.locator('[data-sidebar="sidebar"]').first()).toBeVisible();
            await expect(
                page.locator('[data-sidebar="sidebar"]').first().getByRole("link", { name: "Dashboard" }),
            ).toBeVisible();
        });

        test("sidebar links work", async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 720 });
            await page.goto("/");

            const nav = page
                .locator('[data-sidebar="sidebar"]')
                .first()
                .getByRole("navigation", { name: "Primary" });

            await Promise.all([page.waitForURL("**/sessions"), nav.getByRole("link", { name: "Sessions" }).click()]);

            await Promise.all([page.waitForURL("**/sources"), nav.getByRole("link", { name: "Sources" }).click()]);

            await Promise.all([page.waitForURL("**/templates"), nav.getByRole("link", { name: "Templates" }).click()]);

            await Promise.all([page.waitForURL("**/scheduler"), nav.getByRole("link", { name: "Scheduler" }).click()]);

            await Promise.all([page.waitForURL("**/"), nav.getByRole("link", { name: "Overview" }).click()]);
        });

        test("mobile more menu opens sidebar", async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 667 });
            await page.goto("/");

            const mobileSidebar = page.locator('[data-sidebar="sidebar"][data-mobile="true"]');
            await expect(mobileSidebar).not.toBeVisible();

            await page.getByRole("button", { name: "More navigation" }).click();

            await expect(mobileSidebar).toBeVisible();
        });
    });

    test.describe("Templates", () => {
        test("shows empty state when no templates", async ({ page }) => {
            await page.goto("/templates");

            await expect(page.getByText("No templates yet")).toBeVisible();
        });

        test("can create a template", async ({ page }) => {
            await page.goto("/templates");

            // Click New Template
            await page.getByText("New Template").click();

            // Fill in template details
            await page.getByPlaceholder("Template name...").fill("Test Template");
            await page.getByPlaceholder("Prompt template...").fill("This is a test prompt");

            // Create the template
            await page.getByRole("button", { name: "Create" }).click();

            // Verify template was created
            await expect(page.getByText("Test Template")).toBeVisible();
            await expect(page.getByText("This is a test prompt")).toBeVisible();
        });

        test("can delete a template", async ({ page }) => {
            // First create a template
            await page.goto("/templates");
            await page.getByText("New Template").click();
            await page.getByPlaceholder("Template name...").fill("Delete Me");
            await page.getByPlaceholder("Prompt template...").fill("To be deleted");
            await page.getByRole("button", { name: "Create" }).click();

            // Now delete it
            const templateHeading = page.getByRole("heading", { name: "Delete Me" });
            const templateCard = templateHeading.locator("..").locator("..");
            await templateCard.hover();
            await page.getByRole("button", { name: "Delete template: Delete Me" }).click();

            // Verify it's gone
            await expect(templateHeading).toHaveCount(0);
        });
    });

    test.describe("Workflows", () => {
        test("shows empty state when no workflows", async ({ page }) => {
            await page.goto("/workflows");

            await expect(page.getByText("No workflows yet")).toBeVisible();
            await expect(page.getByText("Create Your First Workflow")).toBeVisible();
        });

        test("can create a workflow", async ({ page }) => {
            await page.goto("/workflows");

            // Click New Workflow
            await page.getByText("New Workflow").click();

            // Fill in workflow details
            await page.getByPlaceholder("Workflow name...").fill("Test Workflow");
            await page.getByPlaceholder("Description (optional)...").fill("A test workflow");

            // Create the workflow
            await page.getByRole("button", { name: "Create" }).click();

            // Verify workflow was created
            await expect(page.getByText("Test Workflow")).toBeVisible();
            await expect(page.getByText("0 steps")).toBeVisible();
        });

        test("can add steps to a workflow", async ({ page }) => {
            // First create a workflow
            await page.goto("/workflows");
            await page.getByText("New Workflow").click();
            await page.getByPlaceholder("Workflow name...").fill("Step Workflow");
            await page.getByRole("button", { name: "Create" }).click();

            // Open visual editor and add a step
            await page.getByRole("link", { name: "Open visual editor" }).click();
            await page.getByRole("button", { name: "Add Step" }).click();
            await page.getByRole("button", { name: "Save Changes" }).click();
            await page.getByRole("button", { name: "Back to workflows" }).click();

            // Verify step was added
            await expect(page.getByText("1 steps")).toBeVisible();
        });
    });

    test.describe("Scheduler", () => {
        test("shows empty state when no jobs exist", async ({ page }) => {
            await page.goto("/scheduler");

            await expect(page.getByText("No scheduled jobs")).toBeVisible();
            await expect(
                page.getByText("Add a job to run a workflow automatically on a schedule.")
            ).toBeVisible();
        });

        test("can open job creation and see workflows in selector", async ({ page }) => {
            // First create a workflow
            await page.goto("/workflows");
            await page.getByText("New Workflow").click();
            await page.getByPlaceholder("Workflow name...").fill("Schedulable Workflow");
            await page.getByRole("button", { name: "Create" }).click();

            // Now go to scheduler
            await page.goto("/scheduler");

            await page.getByRole("button", { name: "New Job" }).click();
            const workflowSelect = page.locator("select").first();
            await expect(workflowSelect).toBeVisible();
            await expect(workflowSelect.locator("option", { hasText: "Schedulable Workflow" })).toHaveCount(1);
        });
    });

    test.describe("Sources", () => {
        test("shows configure API key message when no key", async ({ page }) => {
            await page.goto("/sources");

            await expect(page.getByText("Configure your API key to view sources")).toBeVisible();
            await expect(page.getByText("Go to Settings")).toBeVisible();
        });
    });

    test.describe("Sessions", () => {
        test("shows create session button", async ({ page }) => {
            await page.goto("/sessions");

            await expect(page.getByText("New Session")).toBeVisible();
        });

        test("new session page shows form", async ({ page }) => {
            await page.goto("/sessions/new");

            await expect(page.getByText("New Session")).toBeVisible();
            await expect(page.getByPlaceholder(/Add unit tests/)).toBeVisible();
            await expect(page.getByPlaceholder(/Describe the task/)).toBeVisible();
        });
    });
});
