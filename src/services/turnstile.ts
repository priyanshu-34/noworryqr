import { type Env, hostname, secret, serviceUrl } from '../config/env'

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
