import { defineConfig, devices } from "@playwright/test";

// Not 127.0.0.1: a passkey belongs to a name, never to an address.
const origin = "http://localhost:4318";
const isCI = Boolean(process.env.CI);

export default defineConfig({
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: origin,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    // A port of its own and no lock, so the tests also start while a developer
    // has a preview of this app open.
    command:
      "bun run preview --host localhost --port 4318 --strictPort --bypass-lock",
    cwd: "..",
    url: origin,
  },
});
