import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_LOGO } from '../../src/lib/design'
import { sessionValue } from '../../src/services/session'
import { addCode, addUser, APP, call, env, send } from '../support/helpers'

const login = async (id: string) => ({ cookie: `session=${await sessionValue({ id, email: 'a@b.c' }, env)}` })
let mine: Record<string, string>
let other: Record<string, string>
beforeEach(async () => {
  await addUser('u1')
  await addUser('u2')
  await addCode('mine001', { user_id: 'u1' })
  mine = await login('u1')
  other = await login('u2')
})

const START = 'data:image/png;base64,'
const DESIGN = { dark: '#0a6b4b', light: '#ffffff', logo: `${START}iVBORw0KGgo=`, frame: 'Cafe & <b>"मेन्यू"' }
const put = (id: string, body: Record<string, unknown> = DESIGN, headers = mine) => send('PUT', `/api/designs/${id}`, body, headers)
const get = (id: string, headers = mine) => call(`${APP}/api/designs/${id}`, { headers })
const rows = async () => (await env.DB.prepare('SELECT * FROM designs').all<any>()).results
const saveWifi = async () => (await (await send('POST', '/api/saved', { kind: 'wifi', title: 'Cafe', text: 'WIFI:S:Cafe;;' }, mine)).json<any>()).id

describe('saved designs', () => {
  it('needs login and our own site', async () => {
    expect((await put('mine001', DESIGN, {})).status).toBe(401)
    expect((await get('mine001', {})).status).toBe(401)
    expect((await send('DELETE', '/api/designs/mine001')).status).toBe(401)
    expect((await put('mine001', DESIGN, { ...mine, origin: 'https://evil.com' })).status).toBe(403)
    expect(await rows()).toEqual([])
  })

  it('keeps the newest design of an editable and of a fixed code, and stores nothing readable', async () => {
    for (const id of ['mine001', await saveWifi()]) {
      expect((await put(id, { ...DESIGN, frame: 'Old' })).status).toBe(200)
      expect((await put(id)).status).toBe(200)
      expect(await (await get(id)).json()).toEqual(DESIGN)
    }
    expect(await rows()).toHaveLength(2)
    expect(JSON.stringify(await rows())).not.toMatch(/cafe|0a6b4b|base64/i)
    expect(await (await call(`${APP}/codes`, { headers: mine })).text()).toMatch(/data-design="\/api\/designs\/mine001" data-designed/)
  })

  it('goes back to plain', async () => {
    await put('mine001')
    expect((await send('DELETE', '/api/designs/mine001', undefined, mine)).status).toBe(200)
    expect((await send('DELETE', '/api/designs/mine001', undefined, mine)).status).toBe(200)
    expect((await get('mine001')).status).toBe(404)
    expect(await (await call(`${APP}/codes`, { headers: mine })).text()).not.toContain('data-designed')
  })

  it("hides and protects other people's designs, and codes without an owner", async () => {
    await put('mine001')
    expect((await get('mine001', other)).status).toBe(404)
    expect((await put('mine001', { dark: '#000000', light: '#ffffff' }, other)).status).toBe(404)
    await send('DELETE', '/api/designs/mine001', undefined, other)
    expect(await (await get('mine001')).json()).toEqual(DESIGN)
    await addCode('nobody1')
    expect((await put('nobody1')).status).toBe(404)
    expect((await put('missing')).status).toBe(404)
  })

  it('goes away with its code, but not when someone else asks', async () => {
    const id = await saveWifi()
    await put('mine001')
    await put(id)
    for (const path of ['/api/codes/mine001', `/api/saved/${id}`]) {
      expect((await send('DELETE', path, undefined, other)).status).toBe(404)
      expect(await rows()).not.toHaveLength(0)
      expect((await send('DELETE', path, undefined, mine)).status).toBe(200)
    }
    expect(await rows()).toEqual([])
    expect((await put('mine001')).status).toBe(404)
  })

  it('takes the largest logo', async () => {
    const logo = START + 'A'.repeat(MAX_LOGO - START.length)
    expect((await put('mine001', { ...DESIGN, logo })).status).toBe(200)
    expect((await (await get('mine001')).json<any>()).logo).toBe(logo)
    expect((await put('mine001', { ...DESIGN, logo: `${logo}A` })).status).toBe(422)
  })

  it.each([
    {}, { dark: 'red', light: '#ffffff' }, { dark: '#000000"/><script>', light: '#ffffff' }, { dark: '#000000' },
    { ...DESIGN, logo: 'https://evil.com/x.png' }, { ...DESIGN, logo: 'data:image/svg+xml;base64,AAAA' },
    { ...DESIGN, logo: `${START}AA"/>` }, { ...DESIGN, frame: 'x'.repeat(25) }, { ...DESIGN, frame: 5 },
  ])('refuses bad input %#', async (body) => {
    expect((await put('mine001', body)).status).toBe(422)
  })
})
