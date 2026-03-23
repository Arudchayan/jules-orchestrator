from playwright.sync_api import sync_playwright
import urllib.request
import json

def verify():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        # Use E2E bypass headers to skip login
        context = browser.new_context(extra_http_headers={"x-e2e-bypass-auth": "true"})
        page = context.new_page()

        # 1. Verify Search Page
        page.goto("http://localhost:3000/search")
        page.wait_for_selector('text="Search"')

        # Search for something
        search_input = page.get_by_placeholder("Search by keyword, status, or owner...")
        search_input.fill("test")

        # Take screenshot of search
        page.screenshot(path="search_perf_verify.png", full_page=True)

        # 2. Verify Ping Endpoint
        req = urllib.request.Request("http://localhost:3000/api/ping")
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            print("Ping response:", data)

        browser.close()

if __name__ == "__main__":
    verify()
