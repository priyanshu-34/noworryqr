import { Hono } from 'hono'
import type { App } from '../config/app'
import { limit } from '../config/env'
import { getCode } from '../db/codes'
import { hitLimit } from '../db/limits'
import { addReport } from '../db/reports'
import { ipKey } from '../lib/ip'
import { clientIp } from '../lib/request'
import { DAY } from '../lib/time'
import { currentUser } from '../services/session'
import { verifyBot } from '../services/turnstile'
import { messagePage } from '../views/message'
import { reportPage } from '../views/report'

export const report = new Hono<App>()

report.get('/report', async (c) => c.html(reportPage(c.env, await currentUser(c), { code: c.req.query('code') })))
report.post('/report', async (c) => {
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
