import { app } from './app'
import { type Env, origin } from './config/env'
import { runHourly } from './jobs/hourly'
import { scan } from './routes/scan'

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url)
    const { host } = url
    if (host === env.SHORT_HOST) return scan.fetch(request, env, ctx)
    if (host === env.APP_HOST && url.protocol === 'http:' && origin(host).startsWith('https:')) {
      url.protocol = 'https:'
      return Response.redirect(url.href, 301)
    }
    if (host === env.APP_HOST) return app.fetch(request, env, ctx)
    return new Response('Not found', { status: 404 })
  },
  scheduled(event: ScheduledController, env: Env) {
    return runHourly(env, new Date(event.scheduledTime))
  },
}
