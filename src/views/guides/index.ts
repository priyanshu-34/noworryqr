import type { Env } from '../../config/env'
import { page } from '../layout'
import { about } from './about'
import { checker } from './checker'
import { doTheyExpire } from './do-they-expire'
import { compared } from './plans-compared'
import { privacy } from './privacy'
import { stoppedWorking } from './stopped-working'
import { terms } from './terms'

const render = (content: (env: Env) => unknown) => (env: Env) => page(content(env))

export const guides: Record<string, (env: Env) => string> = {
  '/will-this-qr-code-die': render(checker),
  '/qr-code-stopped-working': render(stoppedWorking),
  '/do-qr-codes-expire': render(doTheyExpire),
  '/free-qr-code-plans-compared': render(compared),
  '/about': render(about),
  '/privacy': render(privacy),
  '/terms': render(terms),
}
