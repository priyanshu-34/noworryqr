import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../../src/config/env'
import { addCode, APP, call, env, mockServices, scanCount, send, SHORT } from '../support/helpers'

const NAMES = ['READ_LIMIT', 'WRITE_LIMIT', 'SCAN_LIMIT'] as const
const keys: string[] = []
/** Every limit is used up. Touching the database throws. */
const full = {
  ...env,
  DB: new Proxy({}, { get: () => { throw new Error('database used') } }),
  ...Object.fromEntries(NAMES.map((name) => [name, { limit: async ({ key }: { key: string }) => (keys.push(`${name} ${key}`), { success: false }) }])),
} as unknown as Env

let outside: ReturnType<typeof mockServices>
beforeEach(() => {
  keys.length = 0
  outside = mockServices()
})
const ip = { 'cf-connecting-ip': '203.0.113.7' }

describe('rate limits', () => {
  it.each([
    ['GET', '/', 'READ'], ['GET', '/codes', 'READ'], ['GET', '/report', 'READ'], ['GET', '/privacy', 'READ'], ['GET', '/nothing', 'READ'],
    ['GET', '/api/codes', 'READ'], ['GET', '/api/codes/mine001/scans', 'READ'], ['HEAD', '/', 'READ'],
    ['GET', '/login', 'WRITE'], ['GET', '/auth/callback', 'WRITE'], ['POST', '/logout', 'WRITE'], ['POST', '/report', 'WRITE'],
    ['POST', '/api/codes', 'WRITE'], ['PATCH', '/api/codes/mine001', 'WRITE'], ['DELETE', '/api/codes/mine001', 'WRITE'],
    ['POST', '/api/saved', 'WRITE'], ['DELETE', '/api/saved/x', 'WRITE'],
    ['GET', '/api/designs/x', 'READ'], ['PUT', '/api/designs/x', 'WRITE'], ['DELETE', '/api/designs/x', 'WRITE'],
  ])('%s %s stops before any work', async (method, path, name) => {
    const res = await send(method, path, undefined, {}, full)
    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).toBe('60')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'")
    if (path.startsWith('/api/')) expect(await res.json()).toEqual({ error: 'too_many' })
    expect(keys).toEqual([`${name}_LIMIT 203.0.113.7`])
    expect(outside).not.toHaveBeenCalled()
  })

  it.each(['/', '/Ab3xK9p', '/x'])('limits scans of %s', async (path) => {
    const res = await call(SHORT + path, { headers: ip }, full)
    expect(res.status).toBe(429)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(keys).toEqual(['SCAN_LIMIT 203.0.113.7'])
  })

  it('groups one IPv6 customer', async () => {
    await call(`${SHORT}/Ab3xK9p`, { headers: { 'cf-connecting-ip': '2001:db8:1:2:aaaa::1' } }, full)
    await call(`${SHORT}/Ab3xK9p`, { headers: { 'cf-connecting-ip': '2001:db8:1:2:bbbb::9' } }, full)
    expect(new Set(keys).size).toBe(1)
  })

  it('keeps printed codes working when the limiter is broken', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await addCode('mine001')
    const broken = { ...env, SCAN_LIMIT: { limit: async () => { throw new Error('down') } } } as unknown as Env
    expect((await call(`${SHORT}/mine001`, { headers: ip }, broken)).status).toBe(302)
    expect(await scanCount('mine001')).toBe(1)
  })

  it('refuses a very large body', async () => {
    const res = await call(`${APP}/api/codes`, { method: 'POST', headers: { origin: APP, 'content-type': 'application/json' }, body: JSON.stringify({ url: 'x'.repeat(40_000) }) })
    expect(res.status).toBe(413)
  })
})
