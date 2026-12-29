import { Hono } from 'hono'
import type { App } from '../config/app'
import { limit } from '../config/env'
import { deleteSaved } from '../db/saved'
import { hitLimit } from '../db/limits'
import { cleanName, readBody } from '../lib/request'
import { HOUR } from '../lib/time'
import { type Content, KINDS, saveCode } from '../services/saved'
import { currentUser } from '../services/session'

/** Fixed codes kept in an account, under /api/saved. */
export const saved = new Hono<App>()

const STARTS: Record<Content['kind'], RegExp> = {
  link: /^https?:\/\//, wifi: /^WIFI:/, contact: /^BEGIN:VCARD/, whatsapp: /^https:\/\/wa\.me\//,
}
const MAX_TEXT = 3000 // more than one QR code can hold

saved.post('/', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const { kind: input, text, title } = await readBody(c)
  const kind = KINDS.find((k) => k === input)
  if (!kind || typeof text !== 'string' || text.length > MAX_TEXT || !STARTS[kind].test(text)) return c.json({ error: 'invalid' }, 422)
  if (await hitLimit(c.env.DB, `save:${user.id}`, limit(c.env, 'CREATES_PER_HOUR'), HOUR)) return c.json({ error: 'too_many' }, 429)
  const result = await saveCode(c.env, user.id, { kind, text, title: cleanName(title) })
  return result === 'full' ? c.json({ error: 'saved_full' }, 409) : c.json({ ok: true }, 201)
})

saved.delete('/:id', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const done = await deleteSaved(c.env.DB, c.req.param('id'), user.id)
  return done ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})
