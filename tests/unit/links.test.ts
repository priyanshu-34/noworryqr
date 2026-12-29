import { beforeEach, describe, expect, it } from 'vitest'
import { normalizeLink } from '../../src/lib/links'
import { checkLink } from '../../src/services/link-check'
import { env, mockServices, services, UNSAFE } from '../support/helpers'

const own = ['app.test', 's.test']
const reason = (link: string) => {
  const result = normalizeLink(link, own)
  return result.ok ? result.url : result.reason
}

describe('normalizeLink', () => {
  it.each([
    ['myshop.com/menu', 'https://myshop.com/menu'],
    ['  http://myshop.com/a?b=1#c ', 'http://myshop.com/a?b=1#c'],
    ['myshop.com:8443/menu', 'https://myshop.com:8443/menu'],
    ['HTTPS://MyShop.com/Menu', 'https://myshop.com/Menu'],
    ['https://例え.jp/x', 'https://xn--r8jz45g.jp/x'],
    ['javascript:alert(1)', 'scheme'],
    ['data:text/html,hi', 'scheme'],
    ['ftp://files.com/a', 'scheme'],
    ['https://user:pw@site.com', 'invalid'],
    ['hi', 'invalid'],
    ['', 'invalid'],
    ['http://localhost:3000', 'invalid'],
    ['http://192.168.1.1/admin', 'invalid'],
    ['http://2130706433/', 'invalid'],
    ['http://[::ffff:1.2.3.4]/', 'invalid'],
    ['https://x.gd/a', 'shortener'],
    ['https://bit.ly/x', 'shortener'],
    ['https://bit.ly./x', 'shortener'],
    ['https://www.tinyurl.com/x', 'shortener'],
    ['https://s.test/Ab3xK9p', 'own'],
    ['app.test', 'own'],
    [`https://a.com/${'x'.repeat(2048)}`, 'too_long'],
    [`https://a.com/${'é'.repeat(1000)}`, 'too_long'],
  ])('%s', (input, expected) => expect(reason(input)).toBe(expected))
})

describe('checkLink', () => {
  beforeEach(() => void mockServices())

  it('reads the answer', async () => {
    expect(await checkLink('https://a.com', env)).toBe('safe')
    services.risk = () => UNSAFE()
    expect(await checkLink('https://a.com', env)).toBe('unsafe')
  })

  it('answers unknown when the check fails', async () => {
    services.risk = () => new Response('no', { status: 500 })
    expect(await checkLink('https://a.com', env)).toBe('unknown')
    services.risk = () => new Response('slow down', { status: 429 })
    expect(await checkLink('https://a.com', env)).toBe('unknown')
    services.risk = () => new Response('bad link', { status: 400 })
    expect(await checkLink('https://a.com', env)).toBe('uncheckable')
    services.risk = () => { throw new DOMException('slow', 'TimeoutError') }
    expect(await checkLink('https://a.com', env)).toBe('unknown')
  })

  it('says when a website does not exist or gives no clear answer', async () => {
    services.risk = () => Response.json({ Status: 3 })
    expect(await checkLink('https://a.com', env)).toBe('uncheckable')
    services.risk = () => Response.json({})
    expect(await checkLink('https://a.com', env)).toBe('unknown')
  })

  it('sends only the website name', async () => {
    const spy = mockServices()
    await checkLink('https://a.com/private?token=1', env)
    expect(String(spy.mock.calls[0]![0])).toBe('https://security.cloudflare-dns.com/dns-query?name=a.com&type=A')
  })

  it('refuses a fake service on a real domain', async () => {
    const fake = { ...env, LINK_CHECK_URL: 'http://localhost:8788/dns-query' }
    await expect(checkLink('https://a.com', fake)).rejects.toThrow('LINK_CHECK_URL')
  })
})
