import { Hono } from 'hono'
import type { App } from '../config/app'
import { origin } from '../config/env'
import { getCode } from '../db/codes'
import { addScan } from '../db/scans'
import { rateLimit } from '../middleware/rate-limit'
import { messagePage } from '../views/message'

/** The short domain. It only sends scans to the real link. */
export const scan = new Hono<App>()

scan.use(async (c, next) => {
  await next()
  c.header('cache-control', 'no-store')
  c.header('x-robots-tag', 'noindex')
  c.header('x-content-type-options', 'nosniff')
  c.header('strict-transport-security', 'max-age=31536000')
  c.header('content-security-policy',
    `default-src 'none'; style-src 'self'; font-src 'self'; img-src ${origin(c.env.APP_HOST)}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`)
})

scan.use(rateLimit(() => 'SCAN_LIMIT'))

scan.get('/', (c) => c.redirect(`${origin(c.env.APP_HOST)}/`))

scan.get('/:id{[A-Za-z0-9]{7}}', async (c) => {
  const code = await getCode(c.env.DB, c.req.param('id'))
  if (!code || code.status === 'deleted') return c.html(messagePage(c.env, 'notFound', true), 404)
  if (code.status === 'blocked') return c.html(messagePage(c.env, 'blocked', true), 410)
  if (c.req.method === 'GET') {
    const day = new Date().toISOString().slice(0, 10)
    c.executionCtx.waitUntil(addScan(c.env.DB, code.id, day).catch((error) => console.error('Scan not counted', error)))
  }
  return c.redirect(code.url)
})

scan.notFound((c) => c.html(messagePage(c.env, 'notFound', true), 404))
scan.onError((error, c) => {
  console.error(error)
  return c.html(messagePage(c.env, 'tryAgain', true), 503, { 'retry-after': '30' })
})
