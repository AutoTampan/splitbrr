import { defineConfig } from "@playwright/test";

/** These run against the live app, unlike everything in e2e. */
export default defineConfig({
  testDir: ".",
  outputDir: "../test-results",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  workers: 3,
  use: {
    baseURL: process.env.LIVE_URL ?? "https://splitbrr.vercel.app",
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
  },
});
