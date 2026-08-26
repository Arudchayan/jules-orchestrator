import { defineConfig, devices } from "@playwright/test";

const e2ePort = process.env.PW_PORT || "3100";
const e2eBaseUrl = process.env.PW_BASE_URL || `http://localhost:${e2ePort}`;
const databaseUrl =
    process.env.DATABASE_URL || "postgresql://jules:jules@127.0.0.1:5432/jules";
const directUrl = process.env.DIRECT_URL || databaseUrl;
const encryptionKey =
    process.env.INTEGRATION_CONFIG_ENCRYPTION_KEY || "e2e-integration-config-encryption-key-32b";

const sharedWebServerEnv = {
    E2E_BYPASS_AUTH: "true",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-placeholder",
    DATABASE_URL: databaseUrl,
    DIRECT_URL: directUrl,
    INTEGRATION_CONFIG_ENCRYPTION_KEY: encryptionKey,
};

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: "html",
    use: {
        baseURL: e2eBaseUrl,
        trace: "on-first-retry",
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
        },
        {
            name: "firefox",
            use: { ...devices["Desktop Firefox"] },
        },
        {
            name: "webkit",
            use: { ...devices["Desktop Safari"] },
        },
        {
            name: "Mobile Chrome",
            use: { ...devices["Pixel 5"] },
        },
        {
            name: "Mobile Safari",
            use: { ...devices["iPhone 12"] },
        },
    ],
    webServer: {
        command:
            process.platform === "win32"
                ? `set E2E_BYPASS_AUTH=true&& set NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321&& set NEXT_PUBLIC_SUPABASE_ANON_KEY=e2e-placeholder&& set DATABASE_URL=${databaseUrl}&& set DIRECT_URL=${directUrl}&& set INTEGRATION_CONFIG_ENCRYPTION_KEY=${encryptionKey}&& npx next dev --turbopack -p ${e2ePort}`
                : `E2E_BYPASS_AUTH=true NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=e2e-placeholder DATABASE_URL='${databaseUrl}' DIRECT_URL='${directUrl}' INTEGRATION_CONFIG_ENCRYPTION_KEY='${encryptionKey}' npx next dev --turbopack -p ${e2ePort}`,
        url: e2eBaseUrl,
        reuseExistingServer: !process.env.CI,
        timeout: 120 * 1000,
        env: sharedWebServerEnv,
    },
});
