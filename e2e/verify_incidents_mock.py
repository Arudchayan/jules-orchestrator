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
            print("Intercepting API calls to return mock incidents...")
            # Intercept API to return a populated incidents list
            page.route("**/api/incidents", lambda route: route.fulfill(
                status=200,
                content_type="application/json",
                body='{"incidents": [{"id": "1", "title": "API Outage", "description": "Payment API is down", "status": "investigating", "severity": "sev1", "startedAt": "2024-03-10T10:00:00.000Z", "eventCount": 3, "lastEventAt": "2024-03-10T10:30:00.000Z"}, {"id": "2", "title": "Slow Database", "description": "Database queries are slow", "status": "open", "severity": "sev2", "startedAt": "2024-03-10T11:00:00.000Z", "eventCount": 1, "lastEventAt": "2024-03-10T11:05:00.000Z"}], "pagination": {"total": 2, "limit": 50, "offset": 0, "hasMore": false}}'
            ))

            # Intercept events API to return empty list
            page.route("**/api/incidents/*/events", lambda route: route.fulfill(
                status=200,
                content_type="application/json",
                body='{"events": []}'
            ))

            print("Navigating to /incidents...")
            page.goto("http://localhost:3000/incidents")

            # Wait for the page header to appear
            print("Waiting for Incidents Timeline header...")
            expect(page.get_by_text("Incident Timeline")).to_be_visible(timeout=10000)

            # Wait a moment for data to fetch
            time.sleep(2)

            # Take a screenshot of the initial state showing the search bar
            print("Taking populated screenshot...")
            page.screenshot(path="verification/incidents_populated.png")

            # Verify search input exists
            print("Locating search input...")
            search_input = page.get_by_placeholder("Search incidents...")
            expect(search_input).to_be_visible()

            print("Typing into search input...")
            search_input.fill("Payment")

            time.sleep(1)

            # Take screenshot with search query filtering the incidents
            print("Taking filtered screenshot...")
            page.screenshot(path="verification/incidents_filtered.png")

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
