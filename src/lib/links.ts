export type LinkResult =
  | { ok: true; url: string }
  | { ok: false; reason: 'invalid' | 'scheme' | 'shortener' | 'own' | 'too_long' }

const MAX_LENGTH = 2048

// Other shorteners hide the real destination from our safety check.
const SHORTENERS = [
  'bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'v.gd', 'ow.ly', 'buff.ly', 'cutt.ly',
  'rebrand.ly', 'shorturl.at', 't.ly', 'tiny.cc', 'rb.gy', 'bl.ink', 's.id', 'lnkd.in', 'shorte.st', 'adf.ly',
  'qrco.de', 'qr.page', 'me-qr.com', 'scan.page', 'l.ead.me', 'dub.sh', 'short.io', 'tny.im', 'u.to', 'soo.gd',
  'x.gd', 'shorturl.com', 'bit.do', 'clck.ru', 'surl.li', 'urlz.fr', 'da.gd', 'qrfy.io', 'q-r.to',
]

const within = (host: string, domains: string[]) => domains.some((d) => host === d || host.endsWith(`.${d}`))

export const isShortener = (host: string) => within(host, SHORTENERS)

/** Checks that text is a normal web link, and adds https:// when it is missing. */
export function parseLink(input: string): LinkResult {
  let text = input.trim()
  if (text.length > MAX_LENGTH) return { ok: false, reason: 'too_long' }
  if (!/^https?:/i.test(text)) {
    // "shop.com:8080" is a host with a port, but "javascript:" is another scheme.
    if (/^[a-z][a-z0-9+.-]*:(?!\d+([/?#]|$))/i.test(text)) return { ok: false, reason: 'scheme' }
    text = `https://${text}`
  }
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return { ok: false, reason: 'invalid' }
  }
  if (url.username || url.password || !url.hostname.includes('.')) return { ok: false, reason: 'invalid' }
  if (url.href.length > MAX_LENGTH) return { ok: false, reason: 'too_long' }
  return { ok: true, url: url.href }
}

/** The stricter check for links that our short links point to. */
export function normalizeLink(input: string, ownHosts: string[]): LinkResult {
  const result = parseLink(input)
  if (!result.ok) return result
  const host = new URL(result.url).hostname.replace(/\.$/, '')
  if (/^\[|^[\d.]+$/.test(host)) return { ok: false, reason: 'invalid' } // an IP address
  if (within(host, ownHosts)) return { ok: false, reason: 'own' }
  if (isShortener(host)) return { ok: false, reason: 'shortener' }
  return result
}
