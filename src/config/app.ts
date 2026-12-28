import type { Context } from 'hono'
import type { Env } from './env'

export type App = { Bindings: Env }
export type C = Context<App>
