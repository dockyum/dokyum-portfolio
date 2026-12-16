import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /island\.spec\.ts/,
    },
    // The island draws WebGL in software here and keeps every core busy. It runs once the other
    // specs are done, so their timing checks (runway drift, page loads) keep the CPU to themselves.
    {
      name: "island",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /island\.spec\.ts/,
      dependencies: ["chromium"],
    },
  ],
  webServer: {
    command: "pnpm dev --hostname 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    env: { NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:4173", TWIN_API_URL: "http://127.0.0.1:9" },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
