import type { MiddlewareHandler } from 'hono'
import type { App } from '../config/app'
import type { Env } from '../config/env'
import { ipGroup } from '../lib/ip'
import { clientIp } from '../lib/request'
import { messagePage } from '../views/message'

type Name = 'READ_LIMIT' | 'WRITE_LIMIT' | 'SCAN_LIMIT'

/** If the limiter itself fails, people get through. A broken limiter must not stop printed codes. */
async function allowed(env: Env, name: Name, key: string): Promise<boolean> {
  try {
    return (await env[name].limit({ key })).success
  } catch (error) {
    console.error(`${name} failed`, error)
    return true
  }
}

/** Counts requests per IP address for one minute, before any database or outside request. */
export const rateLimit = (pick: (method: string, path: string) => Name): MiddlewareHandler<App> => async (c, next) => {
  if (await allowed(c.env, pick(c.req.method, c.req.path), ipGroup(clientIp(c)))) return next()
  c.header('retry-after', '60')
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'too_many' }, 429)
  return c.html(messagePage(c.env, 'tooMany', true), 429)
}
