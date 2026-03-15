from playwright.sync_api import sync_playwright
import time
import glob
import os

def verify_feature():
    # Make sure we have the output directory
    os.makedirs("/tmp/verification", exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        # Setup video recording
        context = browser.new_context(
            record_video_dir="/tmp/verification/video",
            viewport={'width': 1280, 'height': 800}
        )

        # Inject state bypass for auth
        context.add_init_script("""
            localStorage.setItem('jules-orchestrator-store', JSON.stringify({
                "state": {
                    "theme": "dark",
                    "debugMode": false,
                    "models": [
                        {
                            "id": "gpt-4o",
                            "provider": "OpenAI",
                            "name": "GPT-4o",
                            "description": "High-intelligence flagship model for complex tasks",
                            "isEnabled": true,
                            "isDefault": true,
                            "contextWindow": "128k"
                        }
                    ],
                    "workflows": [],
                    "templates": [],
                    "scheduledJobs": [],
                    "skills": [],
                    "runbooks": [],
                    "alertRules": [],
                    "sessions": []
                },
                "version": 1
            }));
        """)

        page = context.new_page()
        page.set_extra_http_headers({"x-e2e-bypass-auth": "true"})

        # 1. Navigate to models page
        print("Navigating to /models")
        page.goto("http://localhost:3000/models")

        # Wait for the page to load and hydrate
        page.wait_for_selector('text="AI Models"')
        time.sleep(1) # Allow for hydration

        # Take a screenshot of the initial state
        page.screenshot(path="/tmp/verification/models_initial.png")
        print("Initial state screenshot captured.")

        # 2. Hover and click Duplicate
        print("Duplicating GPT-4o")
        gpt4o_card = page.locator('.group').filter(has_text='GPT-4o')
        gpt4o_card.hover()
        time.sleep(0.5)

        # Click the duplicate button using aria-label
        duplicate_btn = page.locator('button[aria-label="Duplicate model: GPT-4o"]')
        duplicate_btn.click()

        # Wait for toast
        page.wait_for_selector('text="Model duplicated successfully."')
        time.sleep(1)

        # 3. Use Search
        print("Searching for '(Copy)'")
        search_input = page.get_by_placeholder("Search models...")
        search_input.fill("(Copy)")
        time.sleep(1)

        # Take screenshot of search results
        page.screenshot(path="/tmp/verification/models_search.png")
        print("Search results screenshot captured.")

        # Clear search
        search_input.fill("")
        time.sleep(1)

        # 4. Delete the duplicate
        print("Deleting duplicate")
        copy_card = page.locator('.group').filter(has_text='GPT-4o (Copy)')
        copy_card.hover()
        time.sleep(0.5)

        delete_btn = page.locator('button[aria-label="Delete model: GPT-4o (Copy)"]')
        delete_btn.click()
        time.sleep(1)

        # Confirm deletion in dialog
        page.get_by_role("button", name="Delete").click()

        # Wait for success toast
        page.wait_for_selector('text="Model deleted"')
        time.sleep(1)

        # Final screenshot
        page.screenshot(path="/tmp/verification/models_final.png")
        print("Final state screenshot captured.")

        context.close()
        browser.close()

        # Find the recorded video file
        video_files = glob.glob("/tmp/verification/video/*.webm")
        if video_files:
            print(f"Video saved at: {video_files[0]}")
        else:
            print("No video file found.")

if __name__ == "__main__":
    verify_feature()
