import { Hono } from 'hono'
import type { App } from './config/app'
import { security } from './middleware/security'
import { auth } from './routes/auth'
import { codes } from './routes/codes'
import { pages } from './routes/pages'
import { report } from './routes/report'
import { saved } from './routes/saved'
import { messagePage } from './views/message'

/** The main site. */
export const app = new Hono<App>()

app.use(security)
app.route('/', pages)
app.route('/', auth)
app.route('/', report)
app.route('/api/codes', codes)
app.route('/api/saved', saved)

app.onError((error, c) => {
  console.error(error)
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'server' }, 500)
  return c.html(messagePage(c.env, 'tryAgain'), 500)
})
app.notFound((c) =>
  c.req.path.startsWith('/api/') ? c.json({ error: 'not_found' }, 404) : c.html(messagePage(c.env, 'pageNotFound'), 404))
