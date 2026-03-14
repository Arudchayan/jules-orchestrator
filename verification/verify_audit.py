import time
from playwright.sync_api import sync_playwright

def verify_audit():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        context.add_cookies([
            {
                "name": "next-auth.session-token",
                "value": "mock-token",
                "domain": "localhost",
                "path": "/",
            }
        ])

        # Ensure bypassed auth gets set
        context.set_extra_http_headers({"x-e2e-bypass-auth": "true"})

        page = context.new_page()

        def handle_api(route):
            mock_data = {
                "activities": [
                    {
                        "id": "act-1",
                        "type": "user_login",
                        "action": "created",
                        "entityType": "session",
                        "entityId": "sess-1",
                        "createdAt": "2024-05-20T10:00:00.000Z",
                        "metadata": '{"ip":"192.168.1.1"}',
                        "parsedMetadata": {"ip":"192.168.1.1"},
                        "user": {"id": "usr-1", "name": "Test User", "email": "test@example.com", "image": None},
                        "session": None
                    },
                    {
                        "id": "act-2",
                        "type": "workflow_run",
                        "action": "updated",
                        "entityType": "workflow",
                        "entityId": "wf-1",
                        "createdAt": "2024-05-20T11:30:00.000Z",
                        "metadata": '{"status":"success"}',
                        "parsedMetadata": {"status":"success"},
                        "user": {"id": "usr-2", "name": "System Bot", "email": "bot@example.com", "image": None},
                        "session": None
                    }
                ],
                "pagination": {"total": 2, "limit": 100, "offset": 0, "hasMore": False}
            }
            route.fulfill(status=200, json=mock_data)

        page.route("**/api/activity*", handle_api)

        page.goto("http://localhost:3001/audit", wait_until="networkidle")

        # Use "all time" filter as the mock dates are old
        date_filter = page.locator('select').nth(3)
        date_filter.select_option("all")

        # Wait for logs to render
        page.wait_for_selector('text="user login"')

        page.screenshot(path="verification/audit_unfiltered.png", full_page=True)

        search_input = page.locator('input[placeholder="Search by actor, entity, or metadata"]')
        search_input.fill("test@example.com")

        time.sleep(1)

        page.screenshot(path="verification/audit_filtered.png", full_page=True)

        browser.close()

if __name__ == "__main__":
    verify_audit()
