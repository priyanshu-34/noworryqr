import { isShortener } from './links'

/**
 * direct: the code holds its content itself. ours: our short link. company: a known link or QR code company.
 * short: looks like a short link. website: any other link.
 */
export type Inspection =
  | { kind: 'direct'; what: string }
  | { kind: 'ours' | 'company' | 'short' | 'website'; host: string }

const DIRECT: [RegExp, string][] = [
  [/^WIFI:/i, 'WiFi details'],
  [/^(BEGIN:VCARD|MECARD:|BIZCARD:)/i, 'a contact'],
  [/^upi:/i, 'payment details'],
  [/^(tel|sms|smsto):/i, 'a phone number'],
  [/^(mailto|matmsg):/i, 'an email address'],
  [/^geo:/i, 'a place on a map'],
  [/^BEGIN:V(EVENT|CALENDAR)/i, 'a calendar event'],
]

// Short links that well-known apps make for their own pages.
const APPS = ['wa.me', 'youtu.be', 't.me', 'g.page', 'g.co', 'forms.gle', 'maps.app.goo.gl', 'photos.app.goo.gl', 'fb.me']

/** Says what a QR code depends on, from its text alone. It never opens the link. */
export function inspect(text: string, ownHost: string): Inspection {
  const known = DIRECT.find(([start]) => start.test(text.trim()))
  if (known) return { kind: 'direct', what: known[1] }
  let url: URL
  try {
    url = new URL(/^www\./i.test(text.trim()) ? `https://${text.trim()}` : text.trim())
  } catch {
    return { kind: 'direct', what: 'plain text' }
  }
  if (!/^https?:$/.test(url.protocol)) return { kind: 'direct', what: 'plain text' }
  const host = url.hostname.replace(/^www\./, '')
  if (url.host === ownHost) return { kind: 'ours', host }
  if (APPS.includes(host)) return { kind: 'website', host }
  if (isShortener(host)) return { kind: 'company', host }
  // One mixed part like "/Ab3xK9p" is how most short links look.
  const code = url.pathname.match(/^\/([A-Za-z0-9_-]{4,12})\/?$/)?.[1]
  const mixed = code && (/\d/.test(code) && /[a-z]/i.test(code) || /[a-z][A-Z]/.test(code))
  return { kind: mixed ? 'short' : 'website', host }
}
