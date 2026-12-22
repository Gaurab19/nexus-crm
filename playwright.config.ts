import { defineConfig, devices } from "@playwright/test";

const port = 3210;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  globalTeardown: "./tests/support/clear-test-emails.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Tests the production build, because development mode hides some failures.
    command: `pnpm db:migrate && pnpm build && pnpm start --port ${port}`,
    url: `${baseURL}/sign-in`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgres://nexus:nexus@localhost:5433/nexus_e2e",
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: "e2e-only-secret-that-protects-nothing",
      AUTH_RATE_LIMIT: "off",
      SMTP_URL: "smtp://localhost:1025",
    },
  },
});
