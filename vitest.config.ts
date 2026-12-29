import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations('./migrations'),
          APP_HOST: 'app.test', SHORT_HOST: 's.test',
          GOOGLE_AUTH_URL: 'https://accounts.google.com/o/oauth2/v2/auth',
          GOOGLE_TOKEN_URL: 'https://oauth2.googleapis.com/token',
          LINK_CHECK_URL: 'https://security.cloudflare-dns.com/dns-query',
          TURNSTILE_URL: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
          SESSION_KEY: 'test-session', CONTENT_KEY: 'test-content', MAX_SAVED: '3', IP_HASH_KEY: 'test-ip', GOOGLE_CLIENT_SECRET: 'test',
          TURNSTILE_SECRET: 'test', ALERT_WEBHOOK: 'https://alert.test/hook',
          ANON_CODES_PER_DAY: '3', CREATES_PER_HOUR: '5', EDITS_PER_HOUR: '3', REPORTS_PER_DAY: '3',
          RECHECK_BATCH: '40', ALERT_AT: '10',
        },
      },
    })),
  ],
  test: { include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'], setupFiles: ['tests/support/setup.ts'] },
})
