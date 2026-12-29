import { parseLink } from './links'

// The text inside WiFi, contact and WhatsApp codes. Phones decide what to do from this format.

type Payload = { ok: true; text: string } | { ok: false; reason: string; field: string }
const no = (reason: string, field: string): Payload => ({ ok: false, reason, field })

export function wifi(w: { ssid: string; password: string; open: boolean; hidden: boolean }): Payload {
  if (!w.ssid.trim() || new TextEncoder().encode(w.ssid).length > 32) return no('wifi_name', 'ssid')
  if (!w.open && !/^([ -~]{8,63}|[0-9a-f]{64})$/i.test(w.password)) return no('wifi_password', 'password')
  const escape = (text: string) => text.replace(/[\\;,:"]/g, '\\$&')
  const password = w.open ? '' : `P:${escape(w.password)};`
  return { ok: true, text: `WIFI:T:${w.open ? 'nopass' : 'WPA'};S:${escape(w.ssid)};${password}${w.hidden ? 'H:true;' : ''};` }
}

export function contact(input: Record<'first' | 'last' | 'company' | 'phone' | 'email' | 'website', string>): Payload {
  const [first, last, company, phone, email, website] =
    [input.first, input.last, input.company, input.phone, input.email, input.website].map((value) => value.trim()) as
    [string, string, string, string, string, string]
  if (!first && !last) return no('contact_name', 'first')
  if (phone && !/^\+?[\d\s().-]{3,}$/.test(phone)) return no('phone', 'phone')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return no('email', 'email')
  const link = website ? parseLink(website) : null
  if (link && !link.ok) return no('website', 'website')
  const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ')
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escape(last)};${escape(first)};;;`,
    `FN:${escape(`${first} ${last}`.trim())}`,
    company && `ORG:${escape(company)}`,
    phone && `TEL;TYPE=CELL:${phone.replace(/[^+\d]/g, '')}`,
    email && `EMAIL:${escape(email)}`,
    link?.ok && `URL:${link.url}`,
    'END:VCARD',
  ]
  return { ok: true, text: lines.filter(Boolean).join('\r\n') }
}

/** Needs the country code, because WhatsApp reads a local number as one from another country. */
export function whatsapp({ phone, message }: { phone: string; message: string }): Payload {
  const digits = phone.trim().replace(/^00/, '+').replace(/\(0\)|[\s().-]/g, '')
  if (!/^\+[1-9]\d{7,14}$/.test(digits)) return no('whatsapp', 'wa-phone')
  const text = message.trim().toWellFormed()
  return { ok: true, text: `https://wa.me/${digits.slice(1)}${text && `?text=${encodeURIComponent(text)}`}` }
}

const brightness = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(color.slice(i, i + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Many phones need a dark code on a clearly lighter background. */
export const scansWell = (dark: string, light: string) => (brightness(light) + 0.05) / (brightness(dark) + 0.05) >= 4.5
