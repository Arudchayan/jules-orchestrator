from playwright.sync_api import sync_playwright, Page, expect
import json
import time

def verify_scheduler(page: Page):
    # Set E2E auth bypass header
    page.set_extra_http_headers({"x-e2e-bypass-auth": "true"})

    # Navigate to scheduler page
    page.goto("http://localhost:3000/scheduler")

    # Wait for the page to load
    page.wait_for_selector('text="Autonomous Scheduler"')
    time.sleep(1) # Wait for hydration

    # Verify Import button is present
    import_btn = page.locator('button', has_text="Import")
    expect(import_btn).to_be_visible()

    # Verify Search input is present
    search_input = page.get_by_placeholder("Search scheduled jobs...")
    expect(search_input).to_be_visible()

    # Take screenshot of the empty state with search and import
    page.screenshot(path="verification/scheduler_empty.png")

    # Inject some mock jobs to test search and export
    mock_state = {
        "state": {
            "scheduledJobs": [
                {
                    "id": "job-1",
                    "workflowId": "wf-1",
                    "cron": "0 0 * * *",
                    "enabled": True
                },
                {
                    "id": "job-2",
                    "workflowId": "wf-2",
                    "cron": "*/5 * * * *",
                    "enabled": False
                }
            ],
            "workflows": [
                {
                    "id": "wf-1",
                    "name": "Daily Backup",
                    "steps": [],
                    "createdAt": "2024-01-01T00:00:00Z",
                    "updatedAt": "2024-01-01T00:00:00Z"
                },
                {
                    "id": "wf-2",
                    "name": "Metrics Sync",
                    "steps": [],
                    "createdAt": "2024-01-01T00:00:00Z",
                    "updatedAt": "2024-01-01T00:00:00Z"
                }
            ],
            "theme": "dark",
            "debugMode": False,
            "templates": [],
            "models": [],
            "skills": [],
            "runbooks": []
        },
        "version": 1
    }

    page.evaluate(f"window.localStorage.setItem('jules-orchestrator-store', {json.dumps(json.dumps(mock_state))})")
    page.reload()

    # Wait for populated state
    page.wait_for_selector('text="Daily Backup"')
    time.sleep(1)

    # Verify Export button is present on the job card
    # Find the job card for "Daily Backup"
    job_card = page.locator('.group').filter(has_text="Daily Backup")
    export_btn = job_card.locator('button[title="Export Job"]')
    expect(export_btn).to_be_visible()

    # Take screenshot of populated state
    page.screenshot(path="verification/scheduler_populated.png")

    # Test Search
    search_input = page.get_by_placeholder("Search scheduled jobs...")
    search_input.fill("Sync")
    time.sleep(0.5) # Wait for react render

    # "Daily Backup" should be hidden, "Metrics Sync" should be visible
    expect(page.locator('text="Daily Backup"')).not_to_be_visible()
    expect(page.locator('text="Metrics Sync"')).to_be_visible()

    # Take screenshot of search results
    page.screenshot(path="verification/scheduler_search.png")

    print("Verification completed successfully.")

if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 1280, 'height': 800})
        page = context.new_page()
        try:
            # Wait for dev server to be ready
            import urllib.request
            import time

            max_retries = 30
            for i in range(max_retries):
                try:
                    urllib.request.urlopen("http://localhost:3000/api/ping")
                    break
                except Exception:
                    time.sleep(1)
            else:
                print("Dev server failed to start")
                exit(1)

            verify_scheduler(page)
        finally:
            browser.close()
