import type { Child } from 'hono/jsx'
import type { User } from '../db/users'
import { type Env, origin } from '../config/env'

type Props = {
  env: Env
  title: string
  description: string
  /** Address in search results. Pages without it stay out of search. */
  path?: string
  user?: User | null
  /** Address of the menu link to mark as the page you are on. */
  current?: string
  scripts?: boolean
  /** The short domain shows no menu, because its visitors came to scan. */
  plain?: boolean
  children?: Child
}

export const SITE_LINKS: [string, string][] = [
  ['/will-this-qr-code-die', 'Check a QR code'],
  ['/qr-code-stopped-working', 'QR code stopped working?'],
  ['/do-qr-codes-expire', 'Do QR codes expire?'],
  ['/free-qr-code-plans-compared', 'Free plans compared'],
]

export function Layout({ env, title, description, path, user, current, scripts, plain, children }: Props) {
  const home = origin(env.APP_HOST)
  const url = home + path
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="description" content={description} />
        {path ? (
          <>
            <link rel="canonical" href={url} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={description} />
            <meta property="og:url" content={url} />
            <meta property="og:type" content="website" />
          </>
        ) : (
          <meta name="robots" content="noindex" />
        )}
        <link rel="icon" href={`${home}/icon.svg`} type="image/svg+xml" />
        <link rel="stylesheet" href="/style.css" />
        {scripts && <script src="/app.js" defer></script>}
      </head>
      <body data-user={user ? 'yes' : undefined}>
        {env.TEST_NOTE && <p class="note">{env.TEST_NOTE}</p>}
        {!plain && (
          <header class="bar">
            <div class="inner">
              <a class="brand" href="/"><img src="/icon.svg" alt="" width="26" height="26" />{env.APP_NAME}</a>
              <nav aria-label="Main">
                {user ? (
                  <>
                    <a href="/codes" aria-current={current === '/codes' ? 'page' : undefined}>My codes</a>
                    <form method="post" action="/logout"><button class="link">Sign out</button></form>
                  </>
                ) : (
                  <a href="/login?next=/codes">Sign in</a>
                )}
              </nav>
            </div>
          </header>
        )}
        <main>{children}</main>
        {!plain && (
          <footer>
            <nav class="inner" aria-label="Footer">
              {SITE_LINKS.map(([href, text]) => <a href={href}>{text}</a>)}
              <a href="/about">About</a>
              <a href="/report">Report a code</a>
              <a href="/privacy">Privacy</a>
              <a href="/terms">Terms</a>
              {env.SOURCE_URL && <a href={env.SOURCE_URL}>Source code</a>}
            </nav>
          </footer>
        )}
      </body>
    </html>
  )
}

export const page = (html: unknown) => `<!doctype html>${html}`
