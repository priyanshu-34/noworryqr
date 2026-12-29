export type Env = {
  DB: D1Database
  READ_LIMIT: RateLimit
  WRITE_LIMIT: RateLimit
  SCAN_LIMIT: RateLimit
  APP_NAME: string
  APP_HOST: string
  SHORT_HOST: string
  CONTACT_EMAIL: string
  SOURCE_URL: string
  MAKER: string
  MAX_CODES: string
  MAX_SAVED: string
  GOOGLE_CLIENT_ID: string
  GOOGLE_AUTH_URL: string
  GOOGLE_TOKEN_URL: string
  LINK_CHECK_URL: string
  TURNSTILE_URL: string
  TURNSTILE_SITEKEY: string
  /** Shown on every page of a test version, which also stays out of search. */
  TEST_NOTE?: string
  // Secrets and private limits
  GOOGLE_CLIENT_SECRET: string
  TURNSTILE_SECRET: string
  SESSION_KEY: string
  CONTENT_KEY: string
  IP_HASH_KEY: string
  ALERT_WEBHOOK: string
  ANON_CODES_PER_DAY: string
  CREATES_PER_HOUR: string
  EDITS_PER_HOUR: string
  REPORTS_PER_DAY: string
  RECHECK_BATCH: string
  ALERT_AT: string
}

const isLocal = (host: string) => /^localhost(:\d+)?$/.test(host)

/** http is used only on localhost. */
export const origin = (host: string) =>
  `${/^([a-z0-9-]+\.)?localhost(:\d+)?$/.test(host) ? 'http' : 'https'}://${host}`

export const hostname = (host: string) => host.split(':')[0]!

/** A missing limit stops the request instead of meaning "no limit". */
export function limit(env: Env, name: keyof Env): number {
  const value = Number(env[name])
  if (!Number.isInteger(value) || value < 1) throw new Error(`Setting ${name} is missing or invalid`)
  return value
}

export function secret(env: Env, name: keyof Env): string {
  const value = env[name]
  if (typeof value !== 'string' || !value) throw new Error(`Secret ${name} is missing`)
  return value
}

const TRUSTED = {
  GOOGLE_AUTH_URL: 'https://accounts.google.com/',
  GOOGLE_TOKEN_URL: 'https://oauth2.googleapis.com/',
  LINK_CHECK_URL: 'https://security.cloudflare-dns.com/',
  TURNSTILE_URL: 'https://challenges.cloudflare.com/',
}

/** Fake services are allowed only when the app itself runs on localhost. */
export function serviceUrl(env: Env, name: keyof typeof TRUSTED): string {
  const url = env[name]
  if (!url?.startsWith(TRUSTED[name]) && !isLocal(env.APP_HOST)) {
    throw new Error(`${name} must start with ${TRUSTED[name]}`)
  }
  return url
}
