import { applyD1Migrations, reset } from 'cloudflare:test'
import { afterEach, beforeEach, vi } from 'vitest'
import { env } from './helpers'

beforeEach(async () => {
  await applyD1Migrations(env.DB, (env as any).TEST_MIGRATIONS)
})
afterEach(async () => {
  vi.restoreAllMocks()
  await reset()
})
