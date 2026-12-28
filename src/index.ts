import { Hono } from 'hono'
import { type C, currentUser, finishLogin, hasClaim, login, logout, setClaim } from './auth'
import { contentPages, robots, sitemap } from './content'
import { randomHex, sha256 } from './crypto'
import {
  addReport, addScan, createCode, deleteCode, getCode, getOwnCode, hitLimit, isEditable, listCodes, scansByDay, updateCode,
} from './db'
import { type Env, hostname, limit, origin } from './env'
import { runHourly } from './hourly'
import { ipKey, verifyBot } from './limits'
import { normalizeLink } from './links'
import { codesPage, homePage, messagePage, reportPage } from './pages'
import { checkLink } from './webrisk'

type App = { Bindings: Env }
const HOUR = 3600
const DAY = 24 * HOUR

// Short domain: only sends scans to the real link.

const short = new Hono<App>()

short.use(async (c, next) => {
  await next()
  c.header('cache-control', 'no-store')
  c.header('x-robots-tag', 'noindex')
  c.header('x-content-type-options', 'nosniff')
})

short.get('/', (c) => c.redirect(`${origin(c.env.APP_HOST)}/`))

short.get('/:id{[A-Za-z0-9]{7}}', async (c) => {
  const code = await getCode(c.env.DB, c.req.param('id'))
  if (!code || code.status === 'deleted') return c.html(messagePage(c.env, 'notFound'), 404)
  if (code.status === 'blocked') return c.html(messagePage(c.env, 'blocked'), 410)
  if (c.req.method === 'GET') {
    const day = new Date().toISOString().slice(0, 10)
    c.executionCtx.waitUntil(addScan(c.env.DB, code.id, day).catch((error) => console.error('Scan not counted', error)))
  }
  return c.redirect(code.url)
})

short.notFound((c) => c.html(messagePage(c.env, 'notFound'), 404))
short.onError((error, c) => {
  console.error(error)
  return c.html(messagePage(c.env, 'tryAgain'), 503, { 'retry-after': '30' })
})

// Main site

const app = new Hono<App>()

app.use(async (c, next) => {
  const reads = c.req.method === 'GET' || c.req.method === 'HEAD'
  if (!reads && c.req.header('origin') !== origin(c.env.APP_HOST)) return c.json({ error: 'wrong_origin' }, 403)
  await next()
  const headers = {
    'content-security-policy':
      "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; " +
      "connect-src 'self'; img-src 'self' data: blob:; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-content-type-options': 'nosniff',
    'strict-transport-security': 'max-age=31536000',
  }
  for (const [name, value] of Object.entries(headers)) c.header(name, value)
  if (!c.res.headers.has('cache-control')) c.header('cache-control', 'private, no-store')
})

app.onError((error, c) => {
  console.error(error)
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'server' }, 500)
  return c.html(messagePage(c.env, 'tryAgain'), 500)
})
app.notFound((c) =>
  c.req.path.startsWith('/api/') ? c.json({ error: 'not_found' }, 404) : c.html(messagePage(c.env, 'pageNotFound'), 404))

const clientIp = (c: C) => c.req.header('cf-connecting-ip') ?? 'unknown'

async function readBody(c: C): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const cleanName = (name: unknown) => (typeof name === 'string' ? name.trim().slice(0, 80) : '')

/** Returns the link to save, or the answer to send when it cannot be used. */
async function acceptLink(c: C, input: unknown): Promise<string | Response> {
  const link = normalizeLink(typeof input === 'string' ? input : '', [hostname(c.env.APP_HOST), hostname(c.env.SHORT_HOST)])
  if (!link.ok) return c.json({ error: link.reason }, 422)
  const safety = await checkLink(link.url, c.env)
  if (safety === 'unsafe') return c.json({ error: 'unsafe' }, 422)
  if (safety === 'unknown') return c.json({ error: 'check_failed' }, 503)
  return link.url
}

app.post('/api/codes', async (c) => {
  const user = await currentUser(c)
  if (!user && hasClaim(c)) return c.json({ error: 'login_required' }, 401)

  const body = await readBody(c)
  if (!(await verifyBot(body.botToken, clientIp(c), c.env))) return c.json({ error: 'bot' }, 403)
  const tooMany = user
    ? await hitLimit(c.env.DB, `create:${user.id}`, limit(c.env, 'CREATES_PER_HOUR'), HOUR)
    : await hitLimit(c.env.DB, `ip:${await ipKey(clientIp(c), c.env)}`, limit(c.env, 'ANON_CODES_PER_DAY'), DAY)
  if (tooMany) return c.json({ error: 'too_many' }, 429)

  const url = await acceptLink(c, body.url)
  if (typeof url !== 'string') return url
  const claimSecret = user ? null : randomHex()
  const code = await createCode(
    c.env.DB,
    { url, name: cleanName(body.name), userId: user?.id ?? null, claimHash: claimSecret && (await sha256(claimSecret)) },
    limit(c.env, 'MAX_CODES'),
  )
  if (code === 'limit') return c.json({ error: 'limit' }, 409)
  if (claimSecret) setClaim(c, code.id, claimSecret)
  return c.json({ id: code.id, shortUrl: `${origin(c.env.SHORT_HOST)}/${code.id}` }, 201)
})

app.get('/api/codes', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const max = limit(c.env, 'MAX_CODES')
  const codes = await listCodes(c.env.DB, user.id)
  return c.json(codes.map(({ id, url, name, status, created_at, scans }, i) =>
    ({ id, url, name, status, created_at, scans, editable: i < max, shortUrl: `${origin(c.env.SHORT_HOST)}/${id}` })))
})

app.get('/api/codes/:id/scans', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const code = await getOwnCode(c.env.DB, c.req.param('id'), user.id)
  if (!code) return c.json({ error: 'not_found' }, 404)
  return c.json(await scansByDay(c.env.DB, code.id, 30))
})

app.patch('/api/codes/:id', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const id = c.req.param('id')
  if (!(await getOwnCode(c.env.DB, id, user.id))) return c.json({ error: 'not_found' }, 404)
  if (!(await isEditable(c.env.DB, id, user.id, limit(c.env, 'MAX_CODES')))) return c.json({ error: 'limit' }, 403)
  if (await hitLimit(c.env.DB, `edit:${user.id}`, limit(c.env, 'EDITS_PER_HOUR'), HOUR)) return c.json({ error: 'too_many' }, 429)

  const body = await readBody(c)
  const change: { url?: string; name?: string } = {}
  if (body.name !== undefined) change.name = cleanName(body.name)
  if (body.url !== undefined) {
    const url = await acceptLink(c, body.url)
    if (typeof url !== 'string') return url
    change.url = url
  }
  if (!(await updateCode(c.env.DB, id, user.id, change))) return c.json({ error: 'not_found' }, 404)
  return c.json({ ok: true, ...change })
})

app.delete('/api/codes/:id', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const done = await deleteCode(c.env.DB, c.req.param('id'), user.id)
  return done ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

app.get('/login', login)
app.get('/auth/callback', async (c) => {
  const next = await finishLogin(c)
  return next ? c.redirect(next) : c.html(messagePage(c.env, 'loginFailed'), 400)
})
app.post('/logout', (c) => {
  logout(c)
  return c.redirect('/', 303)
})

app.get('/report', async (c) => c.html(reportPage(c.env, await currentUser(c), { code: c.req.query('code') })))
app.post('/report', async (c) => {
  const user = await currentUser(c)
  const form = await c.req.parseBody()
  const text = (name: string) => (typeof form[name] === 'string' ? (form[name] as string).trim() : '')
  const again = (error: string, status: 403 | 404 | 422 | 429) =>
    c.html(reportPage(c.env, user, { code: text('code'), reason: text('reason'), error }), status)

  if (!(await verifyBot(form['cf-turnstile-response'], clientIp(c), c.env))) return again('Please complete the check and try again.', 403)
  const key = `report:${await ipKey(clientIp(c), c.env)}`
  if (await hitLimit(c.env.DB, key, limit(c.env, 'REPORTS_PER_DAY'), DAY)) return again('You have sent many reports today. Please try again tomorrow.', 429)
  // People can paste the whole short link.
  const id = text('code').match(/([A-Za-z0-9]{7})\/?$/)?.[1]
  const reason = text('reason').slice(0, 500)
  if (!reason) return again('Please say what is wrong.', 422)
  const code = id && (await getCode(c.env.DB, id))
  if (!code || code.status === 'deleted') return again('We could not find that code. Check the link and try again.', 404)
  await addReport(c.env.DB, code.id, reason)
  return c.html(messagePage(c.env, 'reported'))
})

app.get('/', async (c) => c.html(homePage(c.env, await currentUser(c))))
app.get('/codes', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.redirect('/login?next=/codes')
  return c.html(codesPage(c.env, user, await listCodes(c.env.DB, user.id), limit(c.env, 'MAX_CODES')))
})

for (const [path, render] of Object.entries(contentPages)) {
  app.get(path, (c) => {
    c.header('cache-control', 'public, max-age=3600')
    return c.html(render(c.env))
  })
}
app.get('/robots.txt', (c) => c.text(robots(c.env)))
app.get('/sitemap.xml', (c) => c.body(sitemap(c.env), 200, { 'content-type': 'application/xml' }))

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const { host } = new URL(request.url)
    if (host === env.SHORT_HOST) return short.fetch(request, env, ctx)
    if (host === env.APP_HOST) return app.fetch(request, env, ctx)
    return new Response('Not found', { status: 404 })
  },
  scheduled(event: ScheduledController, env: Env) {
    return runHourly(env, new Date(event.scheduledTime))
  },
}
