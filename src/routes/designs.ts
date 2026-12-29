import { Hono } from 'hono'
import type { App } from '../config/app'
import { removeDesign } from '../db/designs'
import { parseDesign } from '../lib/design'
import { readBody } from '../lib/request'
import { readDesign, saveDesign } from '../services/designs'
import { currentUser } from '../services/session'

/** The look of a code in an account, under /api/designs. The ID is that of an editable or a saved code. */
export const designs = new Hono<App>()

designs.get('/:id', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const design = await readDesign(c.env, user.id, c.req.param('id'))
  return design ? c.json(design) : c.json({ error: 'not_found' }, 404)
})

designs.put('/:id', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  const design = parseDesign(await readBody(c))
  if (!design) return c.json({ error: 'design' }, 422)
  const done = await saveDesign(c.env, user.id, c.req.param('id'), design)
  return done ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

/** Going back to plain black and white. A code that has no design is fine too. */
designs.delete('/:id', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'login_required' }, 401)
  await removeDesign(c.env.DB, c.req.param('id'), user.id).run()
  return c.json({ ok: true })
})
