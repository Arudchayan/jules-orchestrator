import time
from playwright.sync_api import sync_playwright

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(
            extra_http_headers={"x-e2e-bypass-auth": "true"}
        )
        page = context.new_page()

        print('Navigating to runbooks...')
        page.goto('http://localhost:3000/runbooks')
        page.wait_for_selector('h1:has-text("Runbooks")')
        print('Taking empty state screenshot...')
        page.screenshot(path='runbooks_empty.png', full_page=True)

        # Click new runbook
        page.get_by_role("button", name="New Runbook").click()
        page.get_by_placeholder("Runbook name").fill("Test Runbook Export")
        page.get_by_placeholder("Step title").fill("First step")
        page.get_by_role("button", name="Create Runbook").click()

        page.wait_for_selector('text=Test Runbook Export')

        # Hover to reveal buttons
        card = page.locator('.group').filter(has_text='Test Runbook Export')
        card.hover()

        print('Taking populated state screenshot...')
        page.screenshot(path='runbooks_populated.png', full_page=True)

        browser.close()

if __name__ == '__main__':
    run()
