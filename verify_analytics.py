from playwright.sync_api import sync_playwright
import time
import os

def run():
    print("Starting Playwright...")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        # Bypassing auth for E2E
        context = browser.new_context(
             extra_http_headers={
                "x-e2e-bypass-auth": "true"
            }
        )
        page = context.new_page()

        try:
            print("Navigating to Analytics page...")
            page.goto("http://localhost:3002/analytics", timeout=60000)

            # Wait for content to load
            print("Waiting for content...")
            try:
                page.wait_for_selector("text=Sessions Over Time", timeout=30000)
            except Exception as e:
                print(f"Selector not found: {e}")
                # Save screenshot for debugging
                page.screenshot(path="verification/debug_analytics.png")
                print("Saved debug screenshot")
                raise e

            # Wait a bit for charts to render
            time.sleep(5)

            print("Taking screenshot...")
            page.screenshot(path="verification/analytics.png", full_page=True)
            print("Screenshot saved to verification/analytics.png")

        except Exception as e:
            print(f"Error: {e}")
            page.screenshot(path="verification/error_analytics.png")
        finally:
            browser.close()

if __name__ == "__main__":
    if not os.path.exists("verification"):
        os.makedirs("verification")
    run()
