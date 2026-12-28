import { beforeEach, describe, expect, it, vi } from 'vitest'
import { runHourly } from '../../src/jobs/hourly'
import { addCode, APP, call, codeRow, env, mockServices, services } from '../support/helpers'

const NOW = new Date('2026-03-01T10:00:05.000Z')
let requests: ReturnType<typeof mockServices>
beforeEach(() => void (requests = mockServices()))
const alerts = () => requests.mock.calls.filter(([url]) => String(url).includes('alert.test')).map(([, init]) => JSON.parse(String(init!.body)).text)
const checked = async () => (await env.DB.prepare("SELECT id FROM codes WHERE checked_at > '2026-02' ORDER BY id").all<any>()).results.length

describe('hourly job', () => {
  it('blocks a link that became unsafe', async () => {
    await addCode('goodone', { url: 'https://good.com/' })
    await addCode('badcode', { url: 'https://bad.com/' })
    services.risk = (uri) => Response.json(uri.includes('bad') ? { threat: {} } : {})
    await runHourly(env, NOW)
    expect((await codeRow('goodone')).status).toBe('active')
    expect((await codeRow('badcode')).status).toBe('blocked')
  })

  it('keeps codes active and tries again when Google does not answer', async () => {
    await addCode('goodone')
    services.risk = () => new Response('', { status: 500 })
    await runHourly(env, NOW)
    expect((await codeRow('goodone')).status).toBe('active')
    expect(await checked()).toBe(0)
  })

  it('checks the 40 oldest first, then the next 40', async () => {
    for (let i = 0; i < 100; i++) {
      await addCode(`code${String(i).padStart(3, '0')}`, { checked_at: `2026-01-01T00:00:00.${String(i).padStart(3, '0')}Z` })
    }
    await runHourly(env, NOW)
    expect(await checked()).toBe(40)
    expect((await codeRow('code039')).checked_at).toBe(NOW.toISOString())
    expect((await codeRow('code040')).checked_at).not.toBe(NOW.toISOString())
    await runHourly(env, new Date(NOW.getTime() + 3600_000))
    expect(await checked()).toBe(80)
  })

  it('does not block a link that was edited during the check', async () => {
    await addCode('mycode1', { url: 'https://bad.com/' })
    services.risk = async () => {
      await env.DB.prepare("UPDATE codes SET url = 'https://good.com/'").run()
      return Response.json({ threat: {} })
    }
    await runHourly(env, NOW)
    expect((await codeRow('mycode1')).status).toBe('active')
  })

  it('deletes expired limits', async () => {
    await env.DB.prepare('INSERT INTO limits VALUES (?,1,?), (?,1,?)').bind('old', NOW.getTime() - 1, 'new', NOW.getTime() + 1).run()
    await runHourly(env, NOW)
    expect((await env.DB.prepare('SELECT key FROM limits').all<any>()).results).toEqual([{ key: 'new' }])
  })

  it('sends one alert a day for many scans, and retries a failed one', async () => {
    await env.DB.prepare("INSERT INTO daily_scans VALUES ('a','2026-03-01',6), ('b','2026-03-01',4), ('a','2026-02-28',99)").run()
    services.alert = () => new Response('', { status: 500 })
    await runHourly(env, NOW)
    services.alert = () => new Response('ok')
    await runHourly(env, NOW)
    await runHourly(env, NOW)
    expect(alerts()).toHaveLength(2)
    expect(alerts()[1]).toContain('10 scans')
  })

  it('stays quiet below the limit', async () => {
    await env.DB.prepare("INSERT INTO daily_scans VALUES ('a','2026-03-01',9)").run()
    await runHourly(env, NOW)
    expect(alerts()).toEqual([])
  })

  it('sends the number of new reports', async () => {
    await addCode('mycode1')
    await env.DB.prepare(
      "INSERT INTO reports (code_id, reason, created_at) VALUES ('mycode1','x','2026-03-01T09:10:00.000Z'), ('mycode1','x','2026-03-01T09:59:59.999Z'), ('mycode1','x','2026-03-01T08:59:00.000Z')",
    ).run()
    await runHourly(env, NOW)
    expect(alerts()).toEqual(['New reports to review: 2'])
  })

  it('runs the other steps when one fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await env.DB.prepare("INSERT INTO daily_scans VALUES ('a','2026-03-01',10)").run()
    await runHourly({ ...env, RECHECK_BATCH: '' }, NOW)
    expect(alerts()).toHaveLength(1)
  })
})

describe('reporting a code', () => {
  const report = (fields: Record<string, string>, token = 'ok') =>
    call(`${APP}/report`, {
      method: 'POST', headers: { origin: APP, 'cf-connecting-ip': '203.0.113.7' },
      body: new URLSearchParams({ ...fields, ...(token ? { 'cf-turnstile-response': token } : {}) }),
    })
  const saved = async () => (await env.DB.prepare('SELECT code_id, reason FROM reports').all<any>()).results

  it('saves a report and does not block the code', async () => {
    await addCode('mycode1')
    expect((await report({ code: 'https://s.test/mycode1', reason: 'Scam' })).status).toBe(200)
    expect(await saved()).toEqual([{ code_id: 'mycode1', reason: 'Scam' }])
    expect((await codeRow('mycode1')).status).toBe('active')
  })

  it('refuses bots, unknown codes, empty reasons and too many reports', async () => {
    await addCode('mycode1')
    expect((await report({ code: 'mycode1', reason: 'Scam' }, '')).status).toBe(403)
    expect((await report({ code: 'nothere', reason: 'Scam' })).status).toBe(404)
    expect((await report({ code: 'mycode1', reason: ' ' })).status).toBe(422)
    expect((await report({ code: 'mycode1', reason: 'Scam' })).status).toBe(200)
    expect((await report({ code: 'mycode1', reason: 'Scam' })).status).toBe(429)
    expect(await saved()).toHaveLength(1)
  })

  it('shows typed text as text', async () => {
    const res = await report({ code: '"><script>alert(1)</script>', reason: 'x' })
    expect(await res.text()).not.toContain('<script>alert')
  })
})
