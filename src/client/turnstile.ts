import { $ } from './dom'

// Turnstile is loaded when someone starts typing, so the page itself opens faster.

declare const turnstile: {
  render(el: HTMLElement, options: Record<string, unknown>): string
  reset(id: string): void
}
let widget: Promise<string> | undefined
let giveToken: (token: string) => void
let token: Promise<string>
const waitForToken = () => (token = new Promise((resolve) => (giveToken = resolve)))

export function startCheck(form: HTMLElement) {
  widget ??= new Promise<string>((resolve, reject) => {
    waitForToken()
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onload = () =>
      resolve(turnstile.render($('#check'), {
        sitekey: form.dataset.sitekey,
        appearance: 'interaction-only',
        callback: (value: string) => giveToken(value),
        'expired-callback': waitForToken,
      }))
    script.onerror = () => {
      widget = undefined
      reject(new Error('no_check'))
    }
    document.head.append(script)
  })
  widget.catch(() => {})
  return widget
}

export async function getToken(form: HTMLElement): Promise<string> {
  await startCheck(form)
  const late = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('no_check')), 60_000))
  return Promise.race([token, late])
}

/** Each token works once, so this asks for the next one. */
export async function resetCheck(): Promise<void> {
  waitForToken()
  turnstile.reset(await widget!)
}
