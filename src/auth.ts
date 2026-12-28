import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { hmac, hmacValid, randomHex, sha256 } from './crypto'
import { claimCode, saveUser, type User } from './db'
import { type Env, origin, secret, serviceUrl } from './env'

export type C = Context<{ Bindings: Env }>

const SESSION_SECONDS = 7 * 24 * 60 * 60
const cookie = (maxAge: number) =>
  ({ httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge }) as const

// Session: "<user, email and expiry as base64>.<signature>"

const encode = (value: unknown) => btoa(encodeURIComponent(JSON.stringify(value)))
const decode = (text: string) => JSON.parse(decodeURIComponent(atob(text)))

export async function sessionValue(user: User, env: Env, expires = Date.now() + SESSION_SECONDS * 1000): Promise<string> {
  const body = encode({ id: user.id, email: user.email, expires })
  return `${body}.${await hmac(secret(env, 'SESSION_KEY'), body)}`
}

export async function currentUser(c: C): Promise<User | null> {
  const [body, signature] = (getCookie(c, 'session') ?? '').split('.')
  if (!body || !signature) return null
  if (!(await hmacValid(secret(c.env, 'SESSION_KEY'), body, signature))) return null
  const { id, email, expires } = decode(body)
  return expires > Date.now() ? { id, email } : null
}

// The key to a code made without login: "<code ID>.<secret>"

export const hasClaim = (c: C) => /^\w{7}\.[0-9a-f]{64}$/.test(getCookie(c, 'claim') ?? '')

export const setClaim = (c: C, id: string, claimSecret: string) =>
  setCookie(c, 'claim', `${id}.${claimSecret}`, cookie(365 * 24 * 60 * 60))

async function claimFromCookie(c: C, userId: string): Promise<void> {
  if (hasClaim(c)) {
    const [id, claimSecret] = getCookie(c, 'claim')!.split('.')
    await claimCode(c.env.DB, id!, await sha256(claimSecret!), userId)
  }
  deleteCookie(c, 'claim', { path: '/', secure: true })
}

// Google login

/** Only a path on our own site is allowed. */
export function safeNext(next: string | undefined, env: Env): string {
  const home = origin(env.APP_HOST)
  try {
    const url = new URL(next ?? '', home)
    if (next?.startsWith('/') && url.origin === home) return url.pathname + url.search
  } catch {}
  return '/codes'
}

const redirectUri = (env: Env) => `${origin(env.APP_HOST)}/auth/callback`

export function login(c: C) {
  const state = randomHex(16)
  const next = safeNext(c.req.query('next'), c.env)
  setCookie(c, 'login', `${state}.${encode(next)}`, cookie(600))
  const url = new URL(serviceUrl(c.env, 'GOOGLE_AUTH_URL'))
  url.search = new URLSearchParams({
    client_id: secret(c.env, 'GOOGLE_CLIENT_ID'),
    redirect_uri: redirectUri(c.env),
    response_type: 'code',
    scope: 'openid email',
    state,
    prompt: 'select_account',
  }).toString()
  return c.redirect(url.href)
}

type IdToken = { iss: string; aud: string; exp: number; sub: string; email: string; email_verified?: boolean }

/** The token comes straight from Google over HTTPS, so its signature needs no check. */
async function fetchIdToken(code: string, env: Env): Promise<IdToken | null> {
  try {
    const res = await fetch(serviceUrl(env, 'GOOGLE_TOKEN_URL'), {
      method: 'POST',
      body: new URLSearchParams({
        code,
        client_id: secret(env, 'GOOGLE_CLIENT_ID'),
        client_secret: secret(env, 'GOOGLE_CLIENT_SECRET'),
        redirect_uri: redirectUri(env),
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(8000),
    })
    const { id_token } = (await res.json()) as { id_token: string }
    const token = JSON.parse(atob(id_token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as IdToken
    const valid =
      ['https://accounts.google.com', 'accounts.google.com'].includes(token.iss) &&
      token.aud === env.GOOGLE_CLIENT_ID && token.exp * 1000 > Date.now() && token.sub && token.email
    return valid ? token : null
  } catch {
    console.error('Google login failed')
    return null
  }
}

/** Returns where to go next, or null when the login is not valid. */
export async function finishLogin(c: C): Promise<string | null> {
  const [state, next] = (getCookie(c, 'login') ?? '').split('.')
  deleteCookie(c, 'login', { path: '/', secure: true })
  if (!state || !next || c.req.query('state') !== state) return null
  if (c.req.query('error')) return '/'
  const token = await fetchIdToken(c.req.query('code') ?? '', c.env)
  if (!token) return null
  const user = await saveUser(c.env.DB, token.sub, token.email)
  await claimFromCookie(c, user.id)
  setCookie(c, 'session', await sessionValue(user, c.env), cookie(SESSION_SECONDS))
  return safeNext(decode(next), c.env)
}

export const logout = (c: C) => deleteCookie(c, 'session', { path: '/', secure: true })
