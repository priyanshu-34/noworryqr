import { beforeEach, describe, expect, it } from 'vitest'
import { sessionValue } from '../../src/services/session'
import { addCode, addUser, APP, call, codeRow, env, mockServices, send, services, SHORT } from '../support/helpers'

let mine: Record<string, string>
beforeEach(async () => {
  mockServices()
  await addUser('u1')
  await addUser('u2')
  await addCode('mine001', { user_id: 'u1' })
  await addCode('other01', { user_id: 'u2' })
  mine = { cookie: `session=${await sessionValue({ id: 'u1', email: 'a@b.c' }, env)}` }
})
const edit = (id: string, body: Record<string, unknown>) => send('PATCH', `/api/codes/${id}`, body, mine)
const location = async (id: string) => (await call(`${SHORT}/${id}`)).headers.get('location')

describe('managing codes', () => {
  it('needs login', async () => {
    expect((await send('GET', '/api/codes')).status).toBe(401)
    expect((await send('GET', '/api/codes/mine001/scans')).status).toBe(401)
    expect((await send('PATCH', '/api/codes/mine001', { name: 'x' })).status).toBe(401)
    expect((await send('DELETE', '/api/codes/mine001')).status).toBe(401)
  })

  it("hides other people's codes", async () => {
    expect((await send('GET', '/api/codes/other01/scans', undefined, mine)).status).toBe(404)
    expect((await edit('other01', { url: 'evil.com' })).status).toBe(404)
    expect((await send('DELETE', '/api/codes/other01', undefined, mine)).status).toBe(404)
    expect(await codeRow('other01')).toMatchObject({ url: 'https://shop.com/menu', status: 'active' })
    const list = await (await send('GET', '/api/codes', undefined, mine)).json<any[]>()
    expect(list.map((c) => c.id)).toEqual(['mine001'])
    expect(list[0]).not.toHaveProperty('claim_hash')
  })

  it('changes where a printed code goes', async () => {
    expect((await edit('mine001', { url: 'shop.com/winter', name: 'Winter' })).status).toBe(200)
    expect(await location('mine001')).toBe('https://shop.com/winter')
    expect((await codeRow('mine001')).name).toBe('Winter')
    await edit('mine001', { name: '' })
    expect(await codeRow('mine001')).toMatchObject({ name: '', url: 'https://shop.com/winter' })
  })

  it('keeps the old link when the new one is unsafe or unchecked', async () => {
    services.risk = () => Response.json({ threat: {} })
    expect((await edit('mine001', { url: 'bad.com' })).status).toBe(422)
    services.risk = () => new Response('', { status: 500 })
    expect((await edit('mine001', { url: 'bad.com' })).status).toBe(503)
    expect(await location('mine001')).toBe('https://shop.com/menu')
  })

  it('keeps a blocked code blocked after an edit', async () => {
    await addCode('blocked', { user_id: 'u1', status: 'blocked' })
    expect((await edit('blocked', { url: 'good.com' })).status).toBe(200)
    expect((await call(`${SHORT}/blocked`)).status).toBe(410)
  })

  it('deletes a code and frees its place', async () => {
    await addCode('mine002', { user_id: 'u1' })
    await addCode('mine003', { user_id: 'u1' })
    const create = () => send('POST', '/api/codes', { url: 'a.com', botToken: 'ok' }, mine)
    expect((await create()).status).toBe(409)
    expect((await send('DELETE', '/api/codes/mine001', undefined, mine)).status).toBe(200)
    expect((await call(`${SHORT}/mine001`)).status).toBe(404)
    expect(await codeRow('mine001')).toMatchObject({ url: '', name: '', user_id: null, status: 'deleted' })
    expect((await edit('mine001', { name: 'x' })).status).toBe(404)
    expect((await create()).status).toBe(201)
  })

  it('limits edits per hour', async () => {
    for (let i = 0; i < 3; i++) expect((await edit('mine001', { name: `${i}` })).status).toBe(200)
    expect((await edit('mine001', { name: 'x' })).status).toBe(429)
  })

  it('edits only the three oldest codes', async () => {
    for (const n of [2, 3, 4]) await addCode(`mine00${n}`, { user_id: 'u1', created_at: `2026-02-0${n}T00:00:00.000Z` })
    const res = await edit('mine004', { name: 'x' })
    expect([res.status, await res.json()]).toEqual([403, { error: 'limit' }])
    const list = await (await send('GET', '/api/codes', undefined, mine)).json<any[]>()
    expect(list.map((c) => c.editable)).toEqual([true, true, true, false])
    await send('DELETE', '/api/codes/mine002', undefined, mine)
    expect((await edit('mine004', { name: 'x' })).status).toBe(200)
  })

  it('shows scans per day and in total', async () => {
    await env.DB.prepare("INSERT INTO daily_scans VALUES ('mine001','2026-01-01',2), ('mine001','2026-01-02',5)").run()
    const days = await (await send('GET', '/api/codes/mine001/scans', undefined, mine)).json()
    expect(days).toEqual([{ day: '2026-01-02', count: 5 }, { day: '2026-01-01', count: 2 }])
    const [code] = await (await send('GET', '/api/codes', undefined, mine)).json<any[]>()
    expect(code.scans).toBe(7)
  })

  it('draws the last 7 days, with empty days, and only for this account', async () => {
    const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
    const add = env.DB.prepare('INSERT INTO daily_scans VALUES (?,?,?)')
    await env.DB.batch([add.bind('mine001', day(0), 3), add.bind('mine001', day(6), 1), add.bind('mine001', day(7), 9), add.bind('other01', day(0), 50)])
    const html = await (await call(`${APP}/codes`, { headers: mine })).text()
    expect(html).toContain('Scans on the last 7 days, oldest first: 1, 0, 0, 0, 0, 0, 3')
  })
})
