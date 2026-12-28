import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { C } from '../config/app'
import { claimCode } from '../db/codes'
import { cookie } from '../lib/cookies'
import { sha256 } from '../lib/crypto'

// The key to a code made without login: "<code ID>.<secret>"

export const hasClaim = (c: C) => /^\w{7}\.[0-9a-f]{64}$/.test(getCookie(c, 'claim') ?? '')

export const setClaim = (c: C, id: string, claimSecret: string) =>
  setCookie(c, 'claim', `${id}.${claimSecret}`, cookie(365 * 24 * 60 * 60))

export async function claimFromCookie(c: C, userId: string): Promise<void> {
  if (hasClaim(c)) {
    const [id, claimSecret] = getCookie(c, 'claim')!.split('.')
    await claimCode(c.env.DB, id!, await sha256(claimSecret!), userId)
  }
  deleteCookie(c, 'claim', { path: '/', secure: true })
}
