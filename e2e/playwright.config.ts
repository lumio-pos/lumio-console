import { defineConfig, devices } from "@playwright/test";

const origin = "http://127.0.0.1:4318";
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
    // Not one of Vite's default ports: Playwright refuses to start while a
    // server that a developer left running answers on this one.
    command: "bun run preview --host 127.0.0.1 --port 4318 --strictPort",
    cwd: "..",
    url: origin,
  },
});
