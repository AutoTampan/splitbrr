import { defineConfig, devices } from "@playwright/test";

const standIns = "http://localhost:3112";
const phone = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  // Screenshots differ slightly between operating systems. The saved ones are from Linux, like the runs on GitHub.
  snapshotPathTemplate: "e2e/screenshots/{arg}{ext}",
  ignoreSnapshots: process.platform !== "linux",
  use: {
    ...phone,
    baseURL: "http://localhost:3111",
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    trace: "retain-on-failure",
    // The app keeps still for people who ask for less motion, which also keeps tests quick and steady.
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    {
      name: "app",
      testIgnore: "speed.spec.ts",
      // Draws letters the same on every machine, whatever its font settings, so screenshots can be compared.
      use: { launchOptions: { args: ["--font-render-hinting=none", "--disable-lcd-text"] } },
    },
    {
      // The engine behind Safari, and behind every other browser on an iPhone.
      name: "safari",
      testIgnore: ["speed.spec.ts", "visual.spec.ts", "crowd.spec.ts"],
      use: { ...devices["iPhone 15"] },
    },
    // Last and alone, so nothing else on the machine slows the page down while it is timed.
    { name: "speed", testMatch: "speed.spec.ts", dependencies: ["app", "safari"], fullyParallel: false },
  ],
  webServer: [
    { command: "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON e2e/stand-ins/server.ts", url: standIns },
    {
      command: "npx next start -p 3111",
      url: "http://localhost:3111",
      // These win over .env.local, so a test run can't reach the real services by accident.
      env: {
        SUPABASE_URL: standIns,
        SUPABASE_PUBLISHABLE_KEY: "test-key",
        GEMINI_API_KEY: "test-key",
        GEMINI_URL: `${standIns}/gemini`,
      },
    },
  ],
});
