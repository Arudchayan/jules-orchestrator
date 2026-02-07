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

            await expect(page.getByText("API Key Required")).toBeVisible();
            await expect(page.getByText("Configure API Key")).toBeVisible();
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
            await expect(page.getByText("Dark")).toBeVisible();
            await expect(page.getByText("Light")).toBeVisible();
            await expect(page.getByText("System")).toBeVisible();
        });

        test("can change theme", async ({ page }) => {
            await page.goto("/settings");

            // Click on light theme
            await page.getByText("Light").click();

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
            await expect(page.getByRole("button", { name: "Dashboard" })).toBeVisible();
        });

        test("sidebar links work", async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 720 });
            await page.goto("/");

            const sidebar = page.locator('[data-sidebar="sidebar"]').first();

            // Sessions -> History
            const sessionsButton = sidebar.getByRole("button", { name: "Sessions" });
            await sessionsButton.click();
            await expect(sessionsButton).toHaveAttribute("aria-expanded", "true");
            const sessionsHistoryLink = sidebar.getByRole("link", { name: "History" });
            await expect(sessionsHistoryLink).toBeVisible();
            await Promise.all([page.waitForURL("**/sessions"), sessionsHistoryLink.click()]);

            // Configuration -> Sources
            const configurationButton = sidebar.getByRole("button", { name: "Configuration" });
            await configurationButton.click();
            if ((await configurationButton.getAttribute("aria-expanded")) !== "true") {
                await configurationButton.click();
            }
            await expect(configurationButton).toHaveAttribute("aria-expanded", "true");
            const sourcesLink = sidebar.getByRole("link", { name: "Sources" });
            await expect(sourcesLink).toBeVisible();
            await Promise.all([page.waitForURL("**/sources"), sourcesLink.click()]);

            // Workflows -> Templates
            const workflowsButton = sidebar.getByRole("button", { name: "Workflows" });
            await workflowsButton.click();
            if ((await workflowsButton.getAttribute("aria-expanded")) !== "true") {
                await workflowsButton.click();
            }
            await expect(workflowsButton).toHaveAttribute("aria-expanded", "true");
            const templatesLink = sidebar.getByRole("link", { name: "Templates" });
            await expect(templatesLink).toBeVisible();
            await Promise.all([page.waitForURL("**/templates"), templatesLink.click()]);

            // Workflows -> Scheduler
            await workflowsButton.click();
            if ((await workflowsButton.getAttribute("aria-expanded")) !== "true") {
                await workflowsButton.click();
            }
            await expect(workflowsButton).toHaveAttribute("aria-expanded", "true");
            const schedulerLink = sidebar.getByRole("link", { name: "Scheduler" });
            await expect(schedulerLink).toBeVisible();
            await Promise.all([page.waitForURL("**/scheduler"), schedulerLink.click()]);

            // Configuration -> Settings
            await configurationButton.click();
            if ((await configurationButton.getAttribute("aria-expanded")) !== "true") {
                await configurationButton.click();
            }
            await expect(configurationButton).toHaveAttribute("aria-expanded", "true");
            const settingsLink = sidebar.getByRole("link", { name: "Settings" });
            await expect(settingsLink).toBeVisible();
            await Promise.all([page.waitForURL("**/settings"), settingsLink.click()]);

            // Dashboard -> Overview
            const dashboardButton = sidebar.getByRole("button", { name: "Dashboard" });
            if ((await dashboardButton.getAttribute("aria-expanded")) !== "true") {
                await dashboardButton.click();
            }
            const overviewLink = sidebar.getByRole("link", { name: "Overview" });
            await expect(overviewLink).toBeVisible();
            await Promise.all([page.waitForURL("**/"), overviewLink.click()]);
        });

        test("mobile menu toggle works", async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 667 });
            await page.goto("/");

            const mobileSidebar = page.locator('[data-sidebar="sidebar"][data-mobile="true"]');
            await expect(mobileSidebar).toHaveCount(0);

            await page.getByRole("button", { name: "Toggle Sidebar" }).first().click();

            await expect(mobileSidebar).toBeVisible();
        });
    });

    test.describe("Templates", () => {
        test("shows seeded templates", async ({ page }) => {
            await page.goto("/templates");

            await expect(page.getByText("Unit Test Generator")).toBeVisible();
            await expect(page.getByText("Security Auditor")).toBeVisible();
            await expect(page.getByRole("button", { name: "Export" })).toBeEnabled();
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
