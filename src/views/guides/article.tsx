import type { Child } from 'hono/jsx'
import type { Env } from '../../config/env'
import { Layout } from '../layout'

export const UPDATED = '29 December 2026'

export function Article({ env, path, title, description, children }: { env: Env; path: string; title: string; description: string; children?: Child }) {
  return (
    <Layout env={env} path={path} title={`${title} | ${env.APP_NAME}`} description={description}>
      <article class="text">
        <h1>{title}</h1>
        {children}
        <p class="soft">Updated {UPDATED}. Written by <a href={`https://x.com/${env.MAKER}`}>@{env.MAKER}</a>, who makes {env.APP_NAME}.</p>
      </article>
    </Layout>
  )
}
