import { type Env, serviceUrl } from '../config/env'

/** "unknown": no answer, try again. "uncheckable": this website name does not work. */
export type Safety = 'safe' | 'unsafe' | 'unknown' | 'uncheckable'

type Answer = { Status?: number; Answer?: { type: number; data: string }[] }

/** Asks Cloudflare's malware-blocking DNS about a link's website. Only the website name is sent. */
export async function checkLink(link: string, env: Env): Promise<Safety> {
  const url = new URL(serviceUrl(env, 'LINK_CHECK_URL'))
  url.searchParams.set('name', new URL(link).hostname)
  url.searchParams.set('type', 'A')
  try {
    const res = await fetch(url.href, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(3000) })
    if (!res.ok) {
      console.error('Link check answered', res.status)
      return res.status === 400 ? 'uncheckable' : 'unknown'
    }
    const { Status, Answer = [] } = (await res.json()) as Answer
    if (typeof Status !== 'number') return 'unknown'
    // Blocked websites get the address 0.0.0.0.
    if (Answer.some(({ type, data }) => type === 1 && data === '0.0.0.0')) return 'unsafe'
    return Status === 0 ? 'safe' : 'uncheckable'
  } catch (error) {
    console.error('Link check failed', error instanceof Error ? error.name : 'error')
    return 'unknown'
  }
}
