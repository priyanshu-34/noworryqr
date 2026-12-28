import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 40_000,
  use: { baseURL: 'http://localhost:8787', channel: process.env.CI ? undefined : 'chrome' },
  webServer: [
    { command: 'npm run fake', port: 8788, reuseExistingServer: !process.env.CI },
    { command: 'npm run dev', url: 'http://localhost:8787/robots.txt', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  ],
})
