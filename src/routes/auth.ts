import { Hono } from 'hono'
import type { App } from '../config/app'
import { finishLogin, startLogin } from '../services/google-login'
import { endSession } from '../services/session'
import { messagePage } from '../views/message'

export const auth = new Hono<App>()

auth.get('/login', (c) =>
  c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET ? startLogin(c) : c.html(messagePage(c.env, 'loginNotReady'), 503),
)
auth.get('/auth/callback', async (c) => {
  const next = await finishLogin(c)
  return next ? c.redirect(next) : c.html(messagePage(c.env, 'loginFailed'), 400)
})
auth.post('/logout', (c) => {
  endSession(c)
  return c.redirect('/', 303)
})
