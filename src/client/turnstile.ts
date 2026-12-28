import { $ } from './dom'

// Turnstile is loaded when someone starts typing, so the page itself opens faster.

declare const turnstile: {
  render(el: HTMLElement, options: Record<string, unknown>): string
  reset(id: string): void
}
const failed = () => new Error('no_check')
const WAIT = 60_000

let widget: Promise<string> | undefined
let token = Promise.withResolvers<string>()
token.promise.catch(() => {})

function waitForToken() {
  token = Promise.withResolvers<string>()
  token.promise.catch(() => {})
}

export function startCheck(form: HTMLElement): Promise<string> {
  widget ??= new Promise<string>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onerror = () => reject(failed())
    script.onload = () => {
      try {
        resolve(turnstile.render($('#check'), {
          sitekey: form.dataset.sitekey,
          appearance: 'interaction-only',
          callback: (value: string) => token.resolve(value),
          'expired-callback': waitForToken,
          'error-callback': () => token.reject(failed()),
        }))
      } catch {
        // An ad blocker can replace the script with an empty one.
        reject(failed())
      }
    }
    document.head.append(script)
  })
  widget.catch(() => (widget = undefined))
  return widget
}

export function getToken(form: HTMLElement): Promise<string> {
  const late = new Promise<never>((_, reject) => setTimeout(() => reject(failed()), WAIT))
  return Promise.race([startCheck(form).then(() => token.promise), late]).catch(async (error) => {
    await resetCheck()
    throw error
  })
}

/** Each token works once, so this asks for the next one. */
export async function resetCheck(): Promise<void> {
  waitForToken()
  try {
    if (widget) turnstile.reset(await widget)
  } catch {
    widget = undefined
  }
}
