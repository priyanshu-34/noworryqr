import { Hono } from 'hono'
import type { App } from '../config/app'
import { limit } from '../config/env'
import { listCodes } from '../db/codes'
import { recentScans } from '../db/scans'
import { lastDays } from '../lib/time'
import { savedCodes } from '../services/saved'
import { currentUser } from '../services/session'
import { codesPage } from '../views/codes'
import { guides } from '../views/guides'
import { homePage } from '../views/home'
import { robots, sitemap } from '../views/search'

export const pages = new Hono<App>()

pages.get('/', async (c) => c.html(homePage(c.env, await currentUser(c))))
pages.get('/codes', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.redirect('/login?next=/codes')
  const days = lastDays(7)
  const [codes, scans, saved] = await Promise.all([
    listCodes(c.env.DB, user.id), recentScans(c.env.DB, user.id, days[0]!), savedCodes(c.env, user.id),
  ])
  const week = (id: string) => days.map((day) => scans.get(id)?.get(day) ?? 0)
  return c.html(codesPage(c.env, user, codes.map((code) => ({ ...code, week: week(code.id) })), saved, limit(c.env, 'MAX_CODES')))
})

for (const [path, render] of Object.entries(guides)) {
  pages.get(path, (c) => {
    c.header('cache-control', 'public, max-age=3600')
    return c.html(render(c.env))
  })
}
pages.get('/robots.txt', (c) => c.text(robots(c.env)))
pages.get('/sitemap.xml', (c) => c.body(sitemap(c.env), 200, { 'content-type': 'application/xml' }))
