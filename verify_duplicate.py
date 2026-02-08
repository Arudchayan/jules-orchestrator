from playwright.sync_api import sync_playwright
import time

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        print("Navigating to workflows...")
        page.goto("http://localhost:3000/workflows")

        # Handle empty state or list state
        # Try to find "New Workflow" button. If not found, look for "Create Your First Workflow"
        try:
            page.wait_for_selector("text=New Workflow", timeout=2000)
            page.get_by_role("button", name="New Workflow").click()
        except:
             page.get_by_role("button", name="Create Your First Workflow").click()

        # Create a new workflow to ensure we have one to duplicate
        print("Creating new workflow...")
        page.get_by_placeholder("Workflow name...").fill("Test Workflow")
        page.get_by_role("button", name="Create").click()

        # Wait for the workflow to appear
        print("Waiting for workflow to appear...")
        page.wait_for_selector("text=Test Workflow")

        # Find the duplicate button and click it
        print("Clicking Duplicate...")
        # The duplicate button is the one with the Copy icon, aria-label="Duplicate workflow"
        # Using first in case there are multiple, but we just created one so it should be fine.
        # We want to duplicate the "Test Workflow" specifically.
        # Ideally locate the card containing "Test Workflow" then find the button inside it.
        # specific_card = page.locator(".group", has_text="Test Workflow")
        # specific_card.get_by_role("button", name="Duplicate workflow").click()

        # Simple approach: just click the first one if we assume the list was empty or we just added to top/bottom.
        # But let's be more precise.
        page.locator("div.group", has_text="Test Workflow").get_by_role("button", name="Duplicate workflow").click()

        # Wait for the copy to appear
        print("Waiting for copy to appear...")
        page.wait_for_selector("text=Test Workflow (Copy)")

        # Take a screenshot
        print("Taking screenshot...")
        page.screenshot(path="verification.png", full_page=True)

        browser.close()

if __name__ == "__main__":
    run()
