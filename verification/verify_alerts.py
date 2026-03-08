from playwright.sync_api import sync_playwright
import time

def verify_alerts():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(extra_http_headers={"x-e2e-bypass-auth": "true"})
        page = context.new_page()

        # Seed local storage with some initial state so we can see an alert rule
        page.goto("http://localhost:3000/")
        page.evaluate("""
            localStorage.setItem('jules-orchestrator-store', JSON.stringify({
                state: {
                    theme: "dark",
                    debugMode: false,
                    workflows: [],
                    templates: [],
                    scheduledJobs: [],
                    models: [],
                    skills: [],
                    runbooks: [],
                    alertRules: [
                        {
                            id: "test-alert-rule-1",
                            name: "High CPU Usage Alert",
                            enabled: true,
                            conditions: [
                                {
                                    id: "cond-1",
                                    field: "severity",
                                    operator: "equals",
                                    value: "high"
                                }
                            ],
                            channels: ["slack", "email"],
                            message: "CPU usage is high across the cluster",
                            escalations: [],
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString()
                        },
                         {
                            id: "test-alert-rule-2",
                            name: "Database Connection Failure",
                            enabled: true,
                            conditions: [
                                {
                                    id: "cond-2",
                                    field: "service",
                                    operator: "equals",
                                    value: "database"
                                }
                            ],
                            channels: ["pagerduty"],
                            message: "Database cannot be reached",
                            escalations: [],
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString()
                        }
                    ]
                },
                version: 1
            }))
        """)

        # Go to Alerts page
        page.goto("http://localhost:3000/alerts")
        page.wait_for_selector('text="Alert Rules"')

        # Wait for hydration
        time.sleep(2)

        # Screenshot the default view with Import button and the Export/Duplicate buttons on the cards
        page.screenshot(path="verification/alerts_default.png")

        # Test Search
        search_input = page.get_by_placeholder("Search alert rules...")
        search_input.fill("Database")
        time.sleep(1) # wait for render

        # Screenshot the search results
        page.screenshot(path="verification/alerts_search.png")

        browser.close()

if __name__ == "__main__":
    verify_alerts()
