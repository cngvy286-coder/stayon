import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests in a real browser (Task 13.1). They cover pages that need no account only:
 * the database is shared with the live site, so the tests never sign in or write data.
 *
 * `npm run test:e2e` builds the app first; Playwright then starts `next start` on port 3100 so it
 * never clashes with `npm run dev` on port 3000.
 */
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests",
  // One worker: the dev machine has little free memory, and a production server is fast anyway.
  workers: 1,
  fullyParallel: false,
  retries: 1,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      testIgnore: /screens\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    {
      name: "mobile",
      testIgnore: /screens\.spec\.ts/,
      use: { ...devices["Pixel 7"] },
    },
    // Screenshots for a human to look at (npm run e2e:screens), not run by test:e2e.
    {
      name: "screens",
      testMatch: /screens\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
