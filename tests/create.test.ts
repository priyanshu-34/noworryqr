import { beforeEach, describe, expect, it } from 'vitest'
import { sessionValue } from '../src/auth'
import { newId, sha256 } from '../src/crypto'
import { ipGroup } from '../src/limits'
import { addCode, addUser, codeRow, env, mockServices, send, services } from './helpers'

beforeEach(() => void mockServices())

const create = (headers: Record<string, string> = {}, body = {}) =>
  send('POST', '/api/codes', { url: 'shop.com/menu', botToken: 'ok', ...body }, headers)
const total = async () => (await env.DB.prepare('SELECT COUNT(*) n FROM codes').first<any>()).n
const session = async (id: string) => ({ cookie: `session=${await sessionValue({ id, email: 'a@b.c' }, env)}` })

describe('creating without login', () => {
  it('creates one code and stores only a hash of its key', async () => {
    const res = await create({}, { name: ' Menu ' })
    expect(res.status).toBe(201)
    const { id, shortUrl } = await res.json<any>()
    expect(id).toMatch(/^[A-Za-z0-9]{7}$/)
    expect(shortUrl).toBe(`https://s.test/${id}`)
    const cookie = res.headers.get('set-cookie')!
    expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Lax/)
    const secret = cookie.match(/claim=\w{7}\.([0-9a-f]{64})/)![1]!
    const row = await codeRow(id)
    expect(row).toMatchObject({ url: 'https://shop.com/menu', name: 'Menu', user_id: null, claim_hash: await sha256(secret) })
    expect(JSON.stringify(row)).not.toContain(secret)
  })

  it('asks for login before a second code', async () => {
    const first = await create()
    const cookie = first.headers.get('set-cookie')!.split(';')[0]!
    const res = await create({ cookie })
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'login_required' })
    expect(await total()).toBe(1)
  })

  it('refuses bots', async () => {
    expect((await create({}, { botToken: undefined })).status).toBe(403)
    services.bot = () => Response.json({ success: false })
    expect((await create()).status).toBe(403)
    services.bot = () => Response.json({ success: true, hostname: 'evil.com' })
    expect((await create()).status).toBe(403)
    expect(await total()).toBe(0)
  })

  it('limits each address without storing it', async () => {
    for (let i = 0; i < 3; i++) expect((await create()).status).toBe(201)
    expect((await create()).status).toBe(429)
    expect((await create({ 'cf-connecting-ip': '198.51.100.1' })).status).toBe(201)
    const { results } = await env.DB.prepare('SELECT * FROM limits').all()
    expect(JSON.stringify(results)).not.toMatch(/203\.0\.113|198\.51/)
  })

  it('refuses unsafe links, and saves nothing when the check fails', async () => {
    services.risk = () => Response.json({ threat: {} })
    expect((await create()).status).toBe(422)
    services.risk = () => new Response('', { status: 500 })
    expect((await create()).status).toBe(503)
    expect(await total()).toBe(0)
  })

  it('refuses requests from other sites', async () => {
    expect((await create({ origin: 'https://evil.com' })).status).toBe(403)
    expect(await total()).toBe(0)
  })

  it('answers bad input clearly', async () => {
    expect((await create({}, { url: 42 })).status).toBe(422)
    expect(await (await create({}, { url: 'javascript:alert(1)' })).json()).toEqual({ error: 'scheme' })
  })
})

describe('creating with login', () => {
  beforeEach(() => addUser('u1'))

  it('lets only one of two requests take the last place', async () => {
    await addCode('aaaaaaa', { user_id: 'u1' })
    await addCode('bbbbbbb', { user_id: 'u1' })
    const auth = await session('u1')
    const results = await Promise.all([create(auth), create(auth)])
    expect(results.map((r) => r.status).sort()).toEqual([201, 409])
    expect(await total()).toBe(3)
  })

  it('limits how many are made per hour, even after deleting', async () => {
    const auth = await session('u1')
    for (let i = 0; i < 5; i++) {
      const { id } = await (await create(auth)).json<any>()
      expect((await send('DELETE', `/api/codes/${id}`, undefined, auth)).status).toBe(200)
    }
    expect((await create(auth)).status).toBe(429)
  })
})

it('stops when a limit setting is missing', async () => {
  const res = await send('POST', '/api/codes', { url: 'shop.com', botToken: 'ok' }, {}, { ...env, ANON_CODES_PER_DAY: '' })
  expect(res.status).toBe(500)
  expect(await total()).toBe(0)
})

it('makes varied 7 character IDs', () => {
  const ids = Array.from({ length: 500 }, newId)
  expect(new Set(ids).size).toBe(500)
  expect(ids.every((id) => /^[A-Za-z0-9]{7}$/.test(id))).toBe(true)
})

it.each([
  ['203.0.113.7', '203.0.113.7'],
  ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
  ['2001:db8::1', '2001:db8:0:0'],
  ['2001:0DB8:0001::', '2001:db8:1:0'],
  ['::1', '0:0:0:0'],
])('groups %s as %s', (ip, group) => expect(ipGroup(ip)).toBe(group))
