from playwright.sync_api import sync_playwright
import time
import json

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    page.on("console", lambda msg: print(f"PAGE LOG: {msg.text}"))

    print("Navigating...")
    page.goto("http://localhost:3000/workflows")

    print("Creating workflow...")
    # Find the button
    page.get_by_role("button", name="New Workflow").click()
    page.get_by_placeholder("Workflow name...").fill("Autosave Test Workflow")
    page.get_by_role("button", name="Create").click()

    # Wait for creation
    page.wait_for_selector("text=Autosave Test Workflow")

    # Get localStorage
    store_json = page.evaluate("localStorage.getItem('jules-orchestrator-store')")
    if not store_json:
        print("Store is empty!")
        return

    data = json.loads(store_json)
    if 'state' not in data:
        print("Store format invalid (missing state)")
        return

    workflows = data['state']['workflows']
    print(f"Workflows count: {len(workflows)}")

    print("Opening editor...")
    # Find the card first
    card = page.locator(".group", has_text="Autosave Test Workflow").first
    card.get_by_role("link", name="Visual Editor").click()

    # Wait for editor
    page.wait_for_selector("text=Visual Editor")

    # Add step
    print("Adding step...")
    page.get_by_role("button", name="Add Step").click()

    print("Waiting for save...")
    try:
        page.wait_for_selector("text=Saving...", timeout=2000)
    except:
        pass
    page.wait_for_selector("text=Saved", timeout=5000)

    # Check localStorage again
    store_json_after = page.evaluate("localStorage.getItem('jules-orchestrator-store')")
    data = json.loads(store_json_after)
    workflows = data['state']['workflows']

    wf = next((w for w in workflows if w['name'] == "Autosave Test Workflow"), None)

    if wf:
        print(f"Workflow found in store. Steps count: {len(wf['steps'])}")
        if 'layoutJson' in wf and wf['layoutJson']:
            print("layoutJson exists")
            try:
                layout = json.loads(wf['layoutJson'])
                print(f"Nodes in layoutJson: {len(layout['nodes'])}")
            except:
                print("Failed to parse layoutJson")
        else:
            print("layoutJson MISSING or empty")
    else:
        print("Workflow NOT found in store!")

    print("Reloading...")
    page.reload()

    # Wait for editor to load again
    page.wait_for_selector(".react-flow__node", timeout=10000)

    nodes = page.locator(".react-flow__node")
    count = nodes.count()
    print(f"Node count: {count}")

    browser.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        run(p)
