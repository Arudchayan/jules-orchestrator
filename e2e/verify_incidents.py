from playwright.sync_api import sync_playwright, expect
import time

def verify_incidents_search():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        # Setup context with bypass auth header as required by E2E testing
        context = browser.new_context(
            extra_http_headers={'x-e2e-bypass-auth': 'true'}
        )
        page = context.new_page()

        try:
            print("Navigating to /incidents...")
            page.goto("http://localhost:3000/incidents")

            # Wait for the page header to appear
            print("Waiting for Incidents Timeline header...")
            expect(page.get_by_text("Incident Timeline")).to_be_visible(timeout=10000)

            # Wait a moment for data to fetch
            time.sleep(2)

            # Take a screenshot of the initial state showing the search bar
            print("Taking initial screenshot...")
            page.screenshot(path="verification/incidents_initial.png")

            # Verify search input exists
            print("Locating search input...")
            search_input = page.get_by_placeholder("Search incidents...")
            expect(search_input).to_be_visible()

            # Since there might not be any incidents created yet, let's just make sure the search bar is there
            print("Typing into search input...")
            search_input.fill("test search query")

            time.sleep(1)

            # Take screenshot with search query
            print("Taking searched screenshot...")
            page.screenshot(path="verification/incidents_searched.png")

            print("Verification complete.")
        except Exception as e:
            print(f"Error during verification: {e}")
            page.screenshot(path="verification/incidents_error.png")
            raise
        finally:
            context.close()
            browser.close()

if __name__ == "__main__":
    verify_incidents_search()
