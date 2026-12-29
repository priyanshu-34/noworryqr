import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 40_000,
  // An installed Chrome sometimes quits by itself during a run. CI uses its own browser and gets no second try.
  retries: process.env.CI ? 0 : 1,
  use: { baseURL: 'http://localhost:8787', channel: process.env.CI ? undefined : 'chrome' },
  webServer: [
    { command: 'npm run fake', port: 8788, reuseExistingServer: !process.env.CI },
    { command: 'npm run dev', url: 'http://localhost:8787/robots.txt', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  ],
})
