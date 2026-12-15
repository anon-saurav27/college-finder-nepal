import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_WEB_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel:process.env.E2E_BROWSER_CHANNEL },
    },
  ],
  webServer: {
    command: process.env.E2E_WEB_URL ? 'pnpm exec next start -H 127.0.0.1 -p ' + Number(new URL(process.env.E2E_WEB_URL).port) : 'pnpm start',
    url: process.env.E2E_WEB_URL || 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 60000,
  },
});

