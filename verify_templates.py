from playwright.sync_api import sync_playwright, expect
import time

def test_templates_export_import(page):
    page.goto("http://localhost:3000/templates")

    # Wait for the text to appear (which indicates the page has loaded)
    page.wait_for_selector('text="Templates"')

    time.sleep(2)

    # Fill in the form
    page.get_by_role("button", name="New Template").click()
    page.get_by_placeholder("Template name...").fill("Test Template 123")
    page.get_by_placeholder("Prompt template...").fill("This is a test prompt")
    page.get_by_role("button", name="Create").click()

    # Wait for the card to be visible
    page.wait_for_selector('text="Test Template 123"')

    # Hover over the card to reveal actions
    card = page.locator('text="Test Template 123"').locator('..').locator('..').locator('..')
    card.hover()

    # Verify export button is present
    export_btn = page.locator('button[aria-label="Export template: Test Template 123"]')
    expect(export_btn).to_be_visible()

    # Verify import button is present at the top
    import_btn = page.locator('button', has_text="Import")
    expect(import_btn).to_be_visible()

    # Take screenshot of the card with hover state showing the export button
    page.screenshot(path="templates-export-import.png")
    print("Screenshot saved to templates-export-import.png")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(extra_http_headers={"x-e2e-bypass-auth": "true"}, viewport={'width': 1280, 'height': 800})

    page = context.new_page()
    test_templates_export_import(page)
    browser.close()
