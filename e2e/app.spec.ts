import { test, expect } from "@playwright/test";

test.describe("Jules Orchestrator", () => {
    test.beforeEach(async ({ page }) => {
        // Clear localStorage before each test
        await page.addInitScript(() => {
            localStorage.clear();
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

            await page.getByText("Configure API Key").click();
            await expect(page).toHaveURL("/settings");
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

            await expect(page.getByText("Jules")).toBeVisible();
            await expect(page.getByText("Orchestrator")).toBeVisible();
        });

        test("sidebar links work", async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 720 });
            await page.goto("/");

            // Navigate to Sessions
            await page.getByRole("link", { name: /Sessions/i }).first().click();
            await expect(page).toHaveURL("/sessions");

            // Navigate to Sources
            await page.getByRole("link", { name: /Sources/i }).click();
            await expect(page).toHaveURL("/sources");

            // Navigate to Workflows
            await page.getByRole("link", { name: /Workflows/i }).click();
            await expect(page).toHaveURL("/workflows");

            // Navigate to Templates
            await page.getByRole("link", { name: /Templates/i }).click();
            await expect(page).toHaveURL("/templates");

            // Navigate to Scheduler
            await page.getByRole("link", { name: /Scheduler/i }).click();
            await expect(page).toHaveURL("/scheduler");

            // Navigate to Settings
            await page.getByRole("link", { name: /Settings/i }).click();
            await expect(page).toHaveURL("/settings");

            // Navigate back to Dashboard
            await page.getByRole("link", { name: /Dashboard/i }).click();
            await expect(page).toHaveURL("/");
        });

        test("mobile menu toggle works", async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 667 });
            await page.goto("/");

            // Sidebar should be hidden initially
            const sidebar = page.locator("aside");
            await expect(sidebar).toHaveClass(/-translate-x-full/);

            // Click the menu button
            await page.getByLabel("Toggle menu").click();

            // Sidebar should now be visible
            await expect(sidebar).toHaveClass(/translate-x-0/);
        });
    });

    test.describe("Templates", () => {
        test("shows empty state when no templates", async ({ page }) => {
            await page.goto("/templates");

            await expect(page.getByText("No templates yet")).toBeVisible();
            await expect(page.getByText("Create Your First Template")).toBeVisible();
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
            const templateCard = page.locator("text=Delete Me").locator("..");
            await templateCard.hover();
            await page.getByRole("button").filter({ has: page.locator("svg") }).last().click();

            // Verify it's gone
            await expect(page.getByText("Delete Me")).not.toBeVisible();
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

            // Expand the workflow
            await page.getByText("Edit Steps").click();

            // Add a step
            await page.getByText("Add Step").click();

            // Configure the step (it defaults to session)
            await page.getByPlaceholder("Describe the task for this step...").fill("Test step prompt");
            await page.getByPlaceholder(/Source ID/).fill("sources/test");

            // Save the step
            await page.getByRole("button", { name: "Save Step" }).click();

            // Verify step was added
            await expect(page.getByText("1 steps")).toBeVisible();
        });
    });

    test.describe("Scheduler", () => {
        test("shows message when no workflows exist", async ({ page }) => {
            await page.goto("/scheduler");

            await expect(page.getByText("No scheduled jobs")).toBeVisible();
            await expect(
                page.getByText("Create a workflow first, then schedule it to run automatically.")
            ).toBeVisible();
        });

        test("shows New Schedule button when workflows exist", async ({ page }) => {
            // First create a workflow
            await page.goto("/workflows");
            await page.getByText("New Workflow").click();
            await page.getByPlaceholder("Workflow name...").fill("Schedulable Workflow");
            await page.getByRole("button", { name: "Create" }).click();

            // Now go to scheduler
            await page.goto("/scheduler");

            await expect(page.getByText("New Schedule")).toBeVisible();
            await expect(page.getByText("New Schedule")).toBeEnabled();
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
