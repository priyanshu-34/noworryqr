import { describe, expect, it } from 'vitest'
import { publicPaths } from '../../src/views/search'
import { APP, call, env } from '../support/helpers'

const count = (html: string, text: RegExp) => html.match(text)?.length ?? 0

describe('public pages', () => {
  it('each has one heading, its own title and description, and its full text', async () => {
    const titles = new Set<string>()
    const descriptions = new Set<string>()
    for (const path of publicPaths) {
      const res = await call(APP + path)
      const html = await res.text()
      expect(res.status, path).toBe(200)
      expect(html.startsWith('<!doctype html>')).toBe(true)
      expect(count(html, /<h1[ >]/g), path).toBe(1)
      expect(html).toContain(`<link rel="canonical" href="${APP}${path}"`)
      expect(html).not.toContain('noindex')
      titles.add(html.match(/<title>(.+?)<\/title>/)![1]!)
      descriptions.add(html.match(/name="description" content="(.+?)"/)![1]!)
      expect(html.replace(/<[^>]+>/g, ' ').split(/\s+/).length, path).toBeGreaterThan(150)
    }
    expect(titles.size).toBe(publicPaths.length)
    expect(descriptions.size).toBe(publicPaths.length)
  })

  it('are exactly the pages in the sitemap', async () => {
    const xml = await (await call(`${APP}/sitemap.xml`)).text()
    expect([...xml.matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1])).toEqual(publicPaths.map((p) => APP + p))
  })

  it('link only to pages that exist', async () => {
    const links = new Set<string>()
    for (const path of publicPaths) {
      const html = await (await call(APP + path)).text()
      for (const [, href] of html.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) links.add(href!.replace(/&amp;/g, '&'))
    }
    for (const link of links) expect((await call(APP + link)).status, link).toBeLessThan(400)
  })

  it('let search and AI crawlers in', async () => {
    const text = await (await call(`${APP}/robots.txt`)).text()
    expect(text).not.toMatch(/Disallow: \/\s*$/m)
    expect(text).not.toMatch(/Googlebot|SearchBot|PerplexityBot/)
    expect(text).toContain(`Sitemap: ${APP}/sitemap.xml`)
  })

  it('keep account pages out of search', async () => {
    expect(await (await call(`${APP}/report`)).text()).toContain('noindex')
    expect((await call(`${APP}/codes`)).headers.get('location')).toBe('/login?next=/codes')
  })

  it('warn visitors and stay out of search in a test version', async () => {
    const note = 'Test version. Do not print these codes.'
    for (const path of publicPaths) {
      const res = await call(APP + path, {}, { ...env, TEST_NOTE: note })
      expect(await res.text(), path).toContain(note)
      expect(res.headers.get('x-robots-tag'), path).toBe('noindex')
    }
    const live = await call(APP)
    expect(await live.text()).not.toContain('class="note"')
    expect(live.headers.get('x-robots-tag')).toBeNull()
  })

  it('send security headers', async () => {
    const { headers } = await call(APP)
    expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(headers.get('content-security-policy')).not.toContain('unsafe')
    expect(headers.get('x-content-type-options')).toBe('nosniff')
  })
})
