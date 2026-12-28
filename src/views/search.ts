import { type Env, origin } from '../config/env'
import { guides } from './guides'

export const publicPaths = ['/', ...Object.keys(guides)]

export const sitemap = (env: Env) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicPaths
    .map((path) => `<url><loc>${origin(env.APP_HOST)}${path}</loc></url>`)
    .join('\n')}\n</urlset>\n`

// Account pages are not listed here. They answer with "noindex", which crawlers must be able to read.
export const robots = (env: Env) => `User-agent: *\nDisallow: /api/\n\nSitemap: ${origin(env.APP_HOST)}/sitemap.xml\n`
