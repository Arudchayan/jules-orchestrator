import json
from playwright.sync_api import sync_playwright

def verify_duplicate_runbook():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={'width': 1280, 'height': 800},
            extra_http_headers={'x-e2e-bypass-auth': 'true'}
        )
        page = context.new_page()

        # Set default timeout
        page.set_default_timeout(30000)

        # Inject Zustand store state with a dummy runbook
        dummy_runbook = {
            "id": "test-runbook-1",
            "name": "Test Incident Runbook",
            "description": "A runbook for testing duplication",
            "steps": [
                {"id": "step-1", "title": "Acknowledge Alert", "detail": "Acknowledge in PagerDuty"}
            ],
            "alertIds": [],
            "scheduleIds": [],
            "createdAt": "2024-05-24T12:00:00.000Z",
            "updatedAt": "2024-05-24T12:00:00.000Z"
        }

        state = {
            "state": {
                "theme": "light",
                "debugMode": False,
                "workflows": [],
                "templates": [],
                "scheduledJobs": [],
                "models": [],
                "skills": [],
                "runbooks": [dummy_runbook]
            },
            "version": 0
        }

        state_str = json.dumps(state)

        page.goto("http://localhost:3000")
        page.evaluate(f"window.localStorage.setItem('jules-orchestrator-store', '{state_str}');")

        # Go to runbooks page
        page.goto("http://localhost:3000/runbooks")

        # Wait for the page to load
        page.wait_for_selector("h1:has-text('Runbooks')")

        # Wait for the runbook to load
        page.wait_for_selector("text=Test Incident Runbook")

        # Hover over the runbook card to reveal actions
        card = page.locator(".group").first
        card.hover()

        # Take a screenshot before clicking duplicate
        page.screenshot(path="verification/runbooks_before_duplicate.png")

        # Click duplicate - force click in case of transition issues
        duplicate_btn = card.locator("button", has_text="")
        # use the nth button in the card
        # delete is the last button, duplicate is the one before it
        buttons = card.locator("button").all()
        # Find the one with CopyPlus icon (it should be the second to last, or just click based on aria-label)
        duplicate_btn = page.get_by_label("Duplicate runbook Test Incident Runbook")
        duplicate_btn.click(force=True)

        # Wait for the toast and the new duplicated runbook to appear
        page.wait_for_selector("text=Test Incident Runbook (Copy)")
        page.wait_for_selector("text=Runbook duplicated successfully.")

        # Take a screenshot after duplication
        page.screenshot(path="verification/runbooks_after_duplicate.png")

        browser.close()

if __name__ == "__main__":
    verify_duplicate_runbook()
