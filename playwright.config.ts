import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4178";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  forbidOnly: true,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, locale: "ko-KR", timezoneId: "Asia/Seoul" },
  projects: [
    { name: "1280px", use: { viewport: { width: 1280, height: 900 } } },
    { name: "390px", use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: "npm run dev:local -- --host 127.0.0.1 --port 4178 --strictPort",
    url: baseURL,
    reuseExistingServer: false,
  },
});
