import { defineConfig, devices } from "@playwright/test"

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000"
const hostname = new URL(baseURL).hostname.toLowerCase()
const isLocal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname)

if (!isLocal && process.env.PLAYWRIGHT_READ_ONLY_REMOTE !== "1") {
  throw new Error("Remote browser checks require PLAYWRIGHT_READ_ONLY_REMOTE=1; tests are read-only and never submit forms.")
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
    browserName: process.env.PLAYWRIGHT_BROWSER === "firefox" ? "firefox" : process.env.PLAYWRIGHT_BROWSER === "webkit" ? "webkit" : "chromium",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  ...(isLocal && process.env.PLAYWRIGHT_EXTERNAL_SERVER !== "1" ? {
    webServer: {
      command: "npm run dev:safe",
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { APP_ENV: "development", PLAYWRIGHT_TEST: "1" },
      stdout: "ignore" as const,
      stderr: "pipe" as const,
    },
  } : {}),
})
