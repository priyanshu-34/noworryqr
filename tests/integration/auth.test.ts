import { beforeEach, describe, expect, it } from 'vitest'
import { safeNext } from '../../src/services/google-login'
import { sessionValue } from '../../src/services/session'
import { sha256 } from '../../src/lib/crypto'
import { addCode, addUser, APP, call, codeRow, env, mockServices, send, services, SHORT } from '../support/helpers'

const SECRET = 'a'.repeat(64)
let claims: Record<string, unknown>

beforeEach(() => {
  mockServices()
  claims = { iss: 'https://accounts.google.com', aud: 'local-client', exp: Date.now() / 1000 + 600, sub: 'g1', email: 'one@mail.test' }
  services.token = () => Response.json({ id_token: `h.${btoa(JSON.stringify(claims))}.s` })
})

const cookies = (res: Response) => res.headers.getSetCookie()
const cookieOf = (res: Response, name: string) => cookies(res).find((c) => c.startsWith(`${name}=`))?.split(';')[0]

async function logIn({ next = '/codes', cookie = '', state = '' } = {}) {
  const start = await call(`${APP}/login?next=${encodeURIComponent(next)}`)
  const url = new URL(start.headers.get('location')!)
  expect(url.origin).toBe('https://accounts.google.com')
  return call(`${APP}/auth/callback?code=x&state=${state || url.searchParams.get('state')}`, {
    headers: { cookie: `${cookieOf(start, 'login')}; ${cookie}` },
  })
}
const users = async () => (await env.DB.prepare('SELECT * FROM users').all<any>()).results

describe('Google login', () => {
  it('starts a session and saves the user once', async () => {
    const res = await logIn()
    expect([res.status, res.headers.get('location')]).toEqual([302, '/codes'])
    expect(cookies(res).find((c) => c.startsWith('session='))).toMatch(/HttpOnly; Secure; SameSite=Lax/)
    claims.email = 'new@mail.test'
    await logIn()
    expect(await users()).toMatchObject([{ google_id: 'g1', email: 'new@mail.test' }])
    expect((await send('GET', '/api/codes', undefined, { cookie: cookieOf(res, 'session')! })).status).toBe(200)
  })

  it.each(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'] as const)('says sign in is not ready when %s is missing', async (name) => {
    const res = await call(`${APP}/login?next=/codes`, {}, { ...env, [name]: '' })
    expect(res.status).toBe(503)
    expect(await res.text()).toContain('Sign in is not ready yet')
  })

  it('refuses a wrong or missing state', async () => {
    expect((await logIn({ state: 'wrong' })).status).toBe(400)
    expect((await call(`${APP}/auth/callback?code=x&state=undefined`)).status).toBe(400)
    expect((await call(`${APP}/auth/callback`)).status).toBe(400)
    expect(await users()).toEqual([])
  })

  it.each([['aud', 'other-app'], ['iss', 'https://evil.com'], ['exp', 1]])('refuses a token with a wrong %s', async (field, value) => {
    claims[field] = value
    const res = await logIn()
    expect(res.status).toBe(400)
    expect(cookieOf(res, 'session')).toBeUndefined()
  })

  it.each(['https://evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', '/.//evil.com', '/..//evil.com', 'evil'])('does not send people to %s', async (next) => {
    expect((await logIn({ next })).headers.get('location')).toBe('/codes')
  })

  it.each(['/.//evil.com', '/..//evil.com'])('safeNext refuses %s', (next) => expect(safeNext(next, env)).toBe('/codes'))

  it('logs out', async () => {
    const res = await send('POST', '/logout')
    expect(res.status).toBe(303)
    expect(res.headers.get('set-cookie')).toMatch(/^session=;.*Max-Age=0/)
    expect((await send('POST', '/logout', undefined, { origin: 'https://evil.com' })).status).toBe(403)
  })
})

describe('sessions', () => {
  const status = async (session: string) => (await send('GET', '/api/codes', undefined, { cookie: `session=${session}` })).status
  const user = { id: 'u1', email: 'a@b.c' }

  it('accepts only an unchanged, current session', async () => {
    const good = await sessionValue(user, env)
    expect(await status(good)).toBe(200)
    const [body, signature] = good.split('.')
    const other = btoa(encodeURIComponent(JSON.stringify({ ...user, id: 'u2', expires: Date.now() + 1e6 })))
    expect(await status(`${other}.${signature}`)).toBe(401)
    expect(await status(`${body}.${'0'.repeat(64)}`)).toBe(401)
    expect(await status(`${body}.`)).toBe(401)
    expect(await status('garbage')).toBe(401)
    expect(await status(await sessionValue(user, env, Date.now() - 1))).toBe(401)
    expect(await status(await sessionValue(user, { ...env, SESSION_KEY: 'other' }))).toBe(401)
  })
})

describe('claiming the first code', () => {
  it('moves the code into the account and removes the key', async () => {
    await addCode('Ab3xK9p', { claim_hash: await sha256(SECRET) })
    const res = await logIn({ cookie: `claim=Ab3xK9p.${SECRET}` })
    expect(cookies(res).find((c) => c.startsWith('claim='))).toMatch(/^claim=;.*Max-Age=0/)
    expect(await codeRow('Ab3xK9p')).toMatchObject({ user_id: (await users())[0].id, claim_hash: null })
  })

  it('refuses a wrong key', async () => {
    await addCode('Ab3xK9p', { claim_hash: await sha256(SECRET) })
    await logIn({ cookie: `claim=Ab3xK9p.${'b'.repeat(64)}` })
    expect((await codeRow('Ab3xK9p')).user_id).toBeNull()
  })

  it('never takes a code that already has an owner', async () => {
    await addUser('u9')
    await addCode('Ab3xK9p', { user_id: 'u9', claim_hash: await sha256(SECRET) })
    await logIn({ cookie: `claim=Ab3xK9p.${SECRET}` })
    expect((await codeRow('Ab3xK9p')).user_id).toBe('u9')
  })

  it('does not lock an owned code when an older one is claimed', async () => {
    await logIn()
    const [user] = await users()
    for (const id of ['aaaaaaa', 'bbbbbbb', 'ccccccc']) await addCode(id, { user_id: user.id })
    await addCode('Ab3xK9p', { claim_hash: await sha256(SECRET), created_at: '2025-01-01T00:00:00.000Z' })
    const res = await logIn({ cookie: `claim=Ab3xK9p.${SECRET}` })
    const edit = (id: string) => send('PATCH', `/api/codes/${id}`, { name: 'x' }, { cookie: cookieOf(res, 'session')! })
    expect((await edit('ccccccc')).status).toBe(200)
    expect((await edit('Ab3xK9p')).status).toBe(403)
  })

  it('claims a fourth code, which keeps working', async () => {
    await logIn()
    const [user] = await users()
    for (const id of ['aaaaaaa', 'bbbbbbb', 'ccccccc']) await addCode(id, { user_id: user.id })
    await addCode('Ab3xK9p', { claim_hash: await sha256(SECRET), created_at: '2026-02-01T00:00:00.000Z' })
    await logIn({ cookie: `claim=Ab3xK9p.${SECRET}` })
    expect((await codeRow('Ab3xK9p')).user_id).toBe(user.id)
    expect((await call(`${SHORT}/Ab3xK9p`)).status).toBe(302)
  })
})
