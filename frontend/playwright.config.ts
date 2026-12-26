import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 45000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:8765",
    viewport: { width: 1440, height: 980 },
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
    launchOptions: process.env.CHROMIUM_PATH
      ? {
          executablePath: process.env.CHROMIUM_PATH,
          args: ["--disable-dev-shm-usage"],
        }
      : {},
  },
  webServer: {
    command: "python e2e_server.py",
    cwd: "../backend",
    url: "http://127.0.0.1:8765/api/health",
    timeout: 60000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 4000 },
  },
});
