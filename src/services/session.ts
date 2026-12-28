import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { C } from '../config/app'
import { type Env, secret } from '../config/env'
import type { User } from '../db/users'
import { cookie } from '../lib/cookies'
import { hmac, hmacValid } from '../lib/crypto'
import { decode, encode } from '../lib/encoding'

const SESSION_SECONDS = 7 * 24 * 60 * 60

/** "<user, email and expiry as base64>.<signature>" */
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

export const startSession = async (c: C, user: User) =>
  setCookie(c, 'session', await sessionValue(user, c.env), cookie(SESSION_SECONDS))

export const endSession = (c: C) => deleteCookie(c, 'session', { path: '/', secure: true })
