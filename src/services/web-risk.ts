import { type Env, secret, serviceUrl } from '../config/env'

export type Safety = 'safe' | 'unsafe' | 'unknown'

/** Asks Google Web Risk about a link. "unknown" means that we got no answer. */
export async function checkLink(link: string, env: Env): Promise<Safety> {
  const url = new URL(serviceUrl(env, 'WEB_RISK_URL'))
  for (const type of ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE']) url.searchParams.append('threatTypes', type)
  url.searchParams.set('uri', link)
  const headers = { 'x-goog-api-key': secret(env, 'WEB_RISK_KEY') }
  try {
    const res = await fetch(url.href, { headers, signal: AbortSignal.timeout(3000) })
    if (!res.ok) {
      console.error('Web Risk answered', res.status)
      return 'unknown'
    }
    return ((await res.json()) as { threat?: unknown }).threat ? 'unsafe' : 'safe'
  } catch (error) {
    console.error('Web Risk failed', error instanceof Error ? error.name : 'error')
    return 'unknown'
  }
}
