import type { MiddlewareHandler } from 'hono'
import type { App } from '../config/app'
import { origin } from '../config/env'

/** Refuses changes sent from other sites, and adds the security headers. */
export const security: MiddlewareHandler<App> = async (c, next) => {
  const reads = c.req.method === 'GET' || c.req.method === 'HEAD'
  if (!reads && c.req.header('origin') !== origin(c.env.APP_HOST)) return c.json({ error: 'wrong_origin' }, 403)
  await next()
  const headers = {
    'content-security-policy':
      "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; " +
      "connect-src 'self'; img-src 'self' data: blob:; style-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-content-type-options': 'nosniff',
    'strict-transport-security': 'max-age=31536000',
  }
  for (const [name, value] of Object.entries(headers)) c.header(name, value)
  if (c.env.TEST_NOTE) c.header('x-robots-tag', 'noindex')
  if (!c.res.headers.has('cache-control')) c.header('cache-control', 'private, no-store')
}
