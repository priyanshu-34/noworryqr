import { describe, expect, it } from 'vitest'
import { addCode, call, env, scanCount, SHORT, APP } from '../support/helpers'

describe('scanning a code', () => {
  it('redirects without caching and counts the scan', async () => {
    await addCode('Ab3xK9p')
    const res = await call(`${SHORT}/Ab3xK9p`)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('https://shop.com/menu')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex')
    await call(`${SHORT}/Ab3xK9p`)
    expect(await scanCount('Ab3xK9p')).toBe(2)
  })

  it('redirects HEAD requests without counting them', async () => {
    await addCode('Ab3xK9p')
    expect((await call(`${SHORT}/Ab3xK9p`, { method: 'HEAD' })).status).toBe(302)
    expect(await scanCount('Ab3xK9p')).toBe(0)
  })

  it('still redirects when counting fails', async () => {
    await addCode('Ab3xK9p')
    await env.DB.prepare('DROP TABLE daily_scans').run()
    expect((await call(`${SHORT}/Ab3xK9p`)).status).toBe(302)
  })

  it('uses a changed link on the next scan', async () => {
    await addCode('Ab3xK9p')
    await env.DB.prepare("UPDATE codes SET url = 'https://shop.com/new'").run()
    expect((await call(`${SHORT}/Ab3xK9p`)).headers.get('location')).toBe('https://shop.com/new')
  })

  it('warns about a blocked code without showing its link', async () => {
    await addCode('Ab3xK9p', { status: 'blocked' })
    const res = await call(`${SHORT}/Ab3xK9p`)
    expect(res.status).toBe(410)
    expect(await res.text()).not.toContain('shop.com')
    expect(await scanCount('Ab3xK9p')).toBe(0)
  })

  it('answers 404 for deleted, unknown and differently cased codes', async () => {
    await addCode('Ab3xK9p', { status: 'deleted' })
    await addCode('Zz3xK9p')
    expect((await call(`${SHORT}/Ab3xK9p`)).status).toBe(404)
    expect((await call(`${SHORT}/nothere`)).status).toBe(404)
    expect((await call(`${SHORT}/zz3xk9p`)).status).toBe(404)
  })

  it('asks people to try again when the database is down', async () => {
    await env.DB.prepare('DROP TABLE reports').run()
    await env.DB.prepare('DROP TABLE codes').run()
    const res = await call(`${SHORT}/Ab3xK9p`)
    expect(res.status).toBe(503)
    expect(await res.text()).not.toMatch(/href="\/(login|report|about)/)
  })

  it('moves the main site to https', async () => {
    const res = await call('http://app.test/about?a=1')
    expect([res.status, res.headers.get('location')]).toEqual([301, `${APP}/about?a=1`])
  })

  it('keeps the two domains separate', async () => {
    await addCode('Ab3xK9p')
    const root = await call(`${SHORT}/`)
    expect([root.status, root.headers.get('location')]).toEqual([302, `${APP}/`])
    expect((await call(`${APP}/Ab3xK9p`)).status).toBe(404)
    expect((await call('https://other.test/Ab3xK9p')).status).toBe(404)
  })
})
