import { defineConfig, devices } from "@playwright/test";

// Roda contra o app já buildado (`npm run build`) e um banco migrado em DATABASE_URL.
const porta = 3200;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${porta}`, trace: "retain-on-failure", locale: "pt-BR", timezoneId: "America/Sao_Paulo" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start -p ${porta}`,
    url: `http://localhost:${porta}/entrar`,
    reuseExistingServer: !process.env.CI,
    env: { BETTER_AUTH_URL: `http://localhost:${porta}` },
  },
});
