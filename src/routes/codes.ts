import { Hono } from 'hono'
import type { App, C } from '../config/app'
import { hostname, limit, origin } from '../config/env'
import { createCode, deleteCode, getOwnCode, isEditable, listCodes, updateCode } from '../db/codes'
import { hitLimit, releaseLimit } from '../db/limits'
import { scansByDay } from '../db/scans'
import { randomHex, sha256 } from '../lib/crypto'
import { ipKey } from '../lib/ip'
import { normalizeLink } from '../lib/links'
import { cleanName, clientIp, readBody } from '../lib/request'
import { DAY, HOUR } from '../lib/time'
import { hasClaim, setClaim } from '../services/claim'
import { currentUser } from '../services/session'
import { verifyBot } from '../services/turnstile'
import { checkLink } from '../services/link-check'

/** The JSON API under /api/codes. */
export const codes = new Hono<App>()

/** Returns the link to save, or the answer to send when it cannot be used. */
async function acceptLink(c: C, input: unknown): Promise<string | Response> {
  const link = normalizeLink(typeof input === 'string' ? input : '', [hostname(c.env.APP_HOST), hostname(c.env.SHORT_HOST)])
  if (!link.ok) return c.json({ error: link.reason }, 422)
  const safety = await checkLink(link.url, c.env)
  if (safety === 'unsafe') return c.json({ error: 'unsafe' }, 422)
  if (safety === 'uncheckable') return c.json({ error: 'invalid' }, 422)
  if (safety === 'unknown') return c.json({ error: 'check_failed' }, 503)
  return link.url
}

codes.post('/', async (c) => {
  const user = await currentUser(c)
  if (!user && hasClaim(c)) return c.json({ error: 'login_required' }, 401)

  const body = await readBody(c)
  if (!(await verifyBot(body.botToken, clientIp(c), c.env))) return c.json({ error: 'bot' }, 403)
  const key = user ? `create:${user.id}` : `ip:${await ipKey(clientIp(c), c.env)}`
  const [max, seconds] = user ? [limit(c.env, 'CREATES_PER_HOUR'), HOUR] : [limit(c.env, 'ANON_CODES_PER_DAY'), DAY]
  if (await hitLimit(c.env.DB, key, max, seconds)) return c.json({ error: 'too_many' }, 429)

  const url = await acceptLink(c, body.url)
  if (typeof url !== 'string') {
    // An outage on our side must not use up someone's limit.
    if (url.status === 503) await releaseLimit(c.env.DB, key)
    return url
  }
  const claimSecret = user ? null : randomHex()
  const code = await createCode(
    c.env.DB,
    { url, name: cleanName(body.name), userId: user?.id ?? null, claimHash: claimSecret && (await sha256(claimSecret)) },
    limit(c.env, 'MAX_CODES'),
  )
  if (code === 'limit') return c.json({ error: 'limit' }, 409)
  if (claimSecret) setClaim(c, code.id, claimSecret)
  return c.json({ id: code.id, shortUrl: `${origin(c.env.SHORT_HOST)}/${code.id}`, owned: !!user }, 201)
})

codes.get('/', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const max = limit(c.env, 'MAX_CODES')
  const codes = await listCodes(c.env.DB, user.id)
  return c.json(codes.map(({ id, url, name, status, created_at, scans }, i) =>
    ({ id, url, name, status, created_at, scans, editable: i < max, shortUrl: `${origin(c.env.SHORT_HOST)}/${id}` })))
})

codes.get('/:id/scans', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const code = await getOwnCode(c.env.DB, c.req.param('id'), user.id)
  if (!code) return c.json({ error: 'not_found' }, 404)
  return c.json(await scansByDay(c.env.DB, code.id, 30))
})

codes.patch('/:id', async (c) => {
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

codes.delete('/:id', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const done = await deleteCode(c.env.DB, c.req.param('id'), user.id)
  return done ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})
