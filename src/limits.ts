import { hmac } from './crypto'
import { type Env, hostname, secret, serviceUrl } from './env'

/** Checks a Turnstile token. Any failure counts as a bot. */
export async function verifyBot(token: unknown, ip: string, env: Env): Promise<boolean> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  const url = serviceUrl(env, 'TURNSTILE_URL')
  const key = secret(env, 'TURNSTILE_SECRET')
  const local = env.APP_HOST.startsWith('localhost')
  // Cloudflare's test keys accept everyone, so they must never run on a real domain.
  if (!local && /^[123]x0{10}/.test(key)) throw new Error('TURNSTILE_SECRET is a test key')
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret: key, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    })
    const result = (await res.json()) as { success?: boolean; hostname?: string }
    return result.success === true && (local || result.hostname === hostname(env.APP_HOST))
  } catch {
    console.error('Turnstile failed')
    return false
  }
}

/** One IPv6 customer usually has a whole /64 block, so only that part is used. */
export function ipGroup(ip: string): string {
  if (!ip.includes(':')) return ip
  const [head = '', tail] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const middle = tail === undefined ? [] : Array(Math.max(0, 8 - left.length - right.length)).fill('0')
  return [...left, ...middle, ...right].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':')
}

/** We store this keyed hash and never the address itself. */
export const ipKey = (ip: string, env: Env) => hmac(secret(env, 'IP_HASH_KEY'), ipGroup(ip))
