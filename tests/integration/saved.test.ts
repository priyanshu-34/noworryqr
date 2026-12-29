import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionValue } from '../../src/services/session'
import { addCode, addUser, APP, call, env, send } from '../support/helpers'

const login = async (id: string) => ({ cookie: `session=${await sessionValue({ id, email: 'a@b.c' }, env)}` })
let mine: Record<string, string>
let other: Record<string, string>
beforeEach(async () => {
  await addUser('u1')
  await addUser('u2')
  mine = await login('u1')
  other = await login('u2')
})
const WIFI = { kind: 'wifi', title: 'Cafe', text: 'WIFI:T:WPA;S:Cafe;P:espresso1;;' }
const save = (body: Record<string, unknown> = WIFI, headers = mine) => send('POST', '/api/saved', body, headers)
const rows = async () => (await env.DB.prepare('SELECT * FROM saved_codes ORDER BY rowid').all<any>()).results
const myCodes = async (headers = mine) => (await call(`${APP}/codes`, { headers })).text()

describe('saving fixed codes', () => {
  it('needs login and our own site', async () => {
    expect((await save(WIFI, {})).status).toBe(401)
    expect((await send('DELETE', '/api/saved/x')).status).toBe(401)
    expect((await save(WIFI, { ...mine, origin: 'https://evil.com' })).status).toBe(403)
    expect(await rows()).toEqual([])
  })

  it('shows the code in My codes and stores nothing readable', async () => {
    expect((await save()).status).toBe(201)
    const html = await myCodes()
    expect(html).toContain('<h3>Cafe</h3>')
    expect(html).toContain('data-text="WIFI:T:WPA;S:Cafe;P:espresso1;;"')
    expect(html).toContain('0 of 3 free editable codes used')
    expect(JSON.stringify(await rows())).not.toMatch(/cafe|espresso|wifi/i)
  })

  it('keeps one copy of the same code, but one for each account', async () => {
    await save()
    expect((await save()).status).toBe(201)
    expect(await rows()).toHaveLength(1)
    await save(WIFI, other)
    const [a, b] = await rows()
    // A leaked database must not show that two people saved the same thing.
    expect(a.content_hash).not.toBe(b.content_hash)
  })

  it("hides and protects other people's codes", async () => {
    await save()
    const [{ id }] = await rows()
    expect(await myCodes(other)).not.toContain('Cafe')
    expect((await send('DELETE', `/api/saved/${id}`, undefined, other)).status).toBe(404)
    expect((await send('DELETE', `/api/saved/${id}`, undefined, mine)).status).toBe(200)
    expect(await rows()).toEqual([])
  })

  it('stops at the limit, and does not use up editable codes', async () => {
    await addCode('mine001', { user_id: 'u1' })
    for (const n of [1, 2, 3]) expect((await save({ ...WIFI, text: `WIFI:S:${n};;` })).status).toBe(201)
    expect((await save()).status).toBe(409)
    expect((await save({ ...WIFI, text: 'WIFI:S:1;;' })).status).toBe(201)
    expect(await myCodes()).toContain('1 of 3 free editable codes used')
  })

  it.each([
    { ...WIFI, kind: 'other' }, { ...WIFI, kind: 'link' }, { ...WIFI, text: 5 }, { kind: 'wifi' },
    { kind: 'link', text: 'javascript:alert(1)' }, { ...WIFI, text: `WIFI:${'x'.repeat(3000)}` },
  ])('refuses bad input %#', async (body) => {
    expect((await save(body)).status).toBe(422)
  })

  it('still opens My codes when one saved code cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await save()
    await save({ kind: 'link', title: '<b>x</b>', text: 'https://a.com/' })
    // Content copied from another row does not open either.
    await env.DB.prepare("UPDATE saved_codes SET content = (SELECT content FROM saved_codes ORDER BY rowid DESC LIMIT 1) WHERE rowid = 1").run()
    const html = await myCodes()
    expect(html).toContain('This saved code cannot be opened')
    expect(html).toContain('&lt;b&gt;x')
  })
})
