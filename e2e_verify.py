from playwright.sync_api import sync_playwright

def test_audit_activity_pages(page):
    # Test activity page
    print("Navigating to Activity page...")
    page.goto("http://localhost:3000/activity")
    page.wait_for_selector("text=Activity")
    page.screenshot(path="activity_page.png")

    # Test audit page
    print("Navigating to Audit page...")
    page.goto("http://localhost:3000/audit")
    page.wait_for_selector("text=Audit Log")
    page.screenshot(path="audit_page.png")
    print("Verification complete.")

if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            test_audit_activity_pages(page)
        finally:
            browser.close()
