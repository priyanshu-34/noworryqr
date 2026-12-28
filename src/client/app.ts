import QRCode from 'qrcode'
import { normalizeLink, parseLink } from '../links'

const $ = <T extends HTMLElement>(selector: string, parent: ParentNode = document) => parent.querySelector<T>(selector)!

const ERRORS: Record<string, string> = {
  invalid: 'This does not look like a web link. Try something like myshop.com/menu.',
  scheme: 'Only web links that start with http or https work here.',
  shortener: 'Please use the full link, not one from a link shortener. We cannot check where those lead.',
  own: 'This is already one of our links. Please use the page you want people to see.',
  too_long: 'This link is too long. The limit is 2,048 characters.',
  unsafe: 'Google lists this link as unsafe, so we cannot use it.',
  check_failed: 'We could not check this link right now. Please try again in a minute.',
  bot: 'The bot check did not pass. Please try again.',
  too_many: 'That is a lot of changes in a short time. Please try again later.',
  limit: 'You have used all your free editable codes. Delete one to make another.',
  login_required: 'Please sign in again.',
  not_found: 'This code no longer exists. Reload the page.',
  no_check: 'The bot check did not load. An ad blocker may be stopping it. Turn it off for this page and try again.',
}
const errorText = (code: string) => ERRORS[code] ?? 'Something went wrong. Please try again.'

async function api(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(path, {
    method,
    ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).catch(() => null)
  const data: any = await res?.json().catch(() => null)
  if (!res?.ok) throw new Error(data?.error ?? 'server')
  return data
}

const QR = { errorCorrectionLevel: 'M', margin: 4 } as const

async function draw(text: string, img: HTMLImageElement, png: HTMLAnchorElement, svg: HTMLAnchorElement) {
  img.src = png.href = await QRCode.toDataURL(text, { ...QR, width: 1024 })
  svg.href = URL.createObjectURL(new Blob([await QRCode.toString(text, { ...QR, type: 'svg' })], { type: 'image/svg+xml' }))
}

for (const button of document.querySelectorAll<HTMLElement>('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog')!.close())
}

// Turnstile is loaded when someone starts typing, so the page itself opens faster.

declare const turnstile: {
  render(el: HTMLElement, options: Record<string, unknown>): string
  reset(id: string): void
}
let widget: Promise<string> | undefined
let giveToken: (token: string) => void
let token: Promise<string>
const waitForToken = () => (token = new Promise((resolve) => (giveToken = resolve)))

function startCheck(form: HTMLElement) {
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

async function getToken(form: HTMLElement): Promise<string> {
  await startCheck(form)
  const late = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('no_check')), 60_000))
  return Promise.race([token, late])
}

function makePage(form: HTMLFormElement) {
  const signedIn = document.body.dataset.user === 'yes'
  const url = $<HTMLInputElement>('#url')
  const name = $<HTMLInputElement>('#name')
  const message = $('#message')
  const button = $<HTMLButtonElement>('button[type=submit]', form)
  const type = () => (form.elements.namedItem('type') as RadioNodeList).value

  async function show(text: string, after: string) {
    await draw(text, $('#qr'), $('#png'), $('#svg'))
    $<HTMLImageElement>('#qr').alt = `QR code that holds ${text}`
    $('#holds').textContent = `This code holds ${text}`
    $('#after').textContent = after
    $('#empty').hidden = true
    $('#ready').hidden = false
  }
  const CLAIM = 'Sign in to edit this code later. Without an account, this code keeps working but cannot be changed.'

  const updateType = () => ($('#name-field').hidden = type() === 'fixed')
  form.addEventListener('change', updateType)
  form.addEventListener('focusin', () => type() === 'editable' && void startCheck(form).catch(() => {}))

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (button.disabled) return
    button.disabled = true
    message.textContent = ''
    url.removeAttribute('aria-invalid')
    try {
      if (type() === 'fixed') {
        const link = parseLink(url.value)
        if (!link.ok) throw new Error(link.reason)
        await show(link.url, 'This code holds your link directly. It works without us, but it cannot be changed.')
      } else {
        const link = normalizeLink(url.value, [])
        if (!link.ok) throw new Error(link.reason)
        button.textContent = 'Creating…'
        const botToken = await getToken(form)
        const code = await api('POST', '/api/codes', { url: link.url, name: name.value, botToken }).finally(async () => {
          // Each token works once.
          waitForToken()
          turnstile.reset(await widget!)
        })
        if (!signedIn) localStorage.setItem('lastCode', code.shortUrl)
        await show(code.shortUrl, signedIn ? 'Saved in My codes. You can change its link there at any time.' : CLAIM)
      }
      if (innerWidth < 800) $('#result').scrollIntoView({ block: 'start' })
    } catch (error) {
      const code = (error as Error).message
      if (code === 'login_required') {
        sessionStorage.setItem('draft', JSON.stringify({ url: url.value, name: name.value }))
        $<HTMLDialogElement>('#login').showModal()
      } else {
        message.textContent = errorText(code)
        if (['invalid', 'scheme', 'shortener', 'own', 'too_long', 'unsafe'].includes(code)) {
          url.setAttribute('aria-invalid', 'true')
          url.focus()
        }
      }
    } finally {
      button.disabled = false
      button.textContent = 'Create QR code'
    }
  })

  // Puts back the typed link after signing in.
  const draft = JSON.parse(sessionStorage.getItem('draft') ?? 'null')
  if (draft) {
    url.value = draft.url
    name.value = draft.name
    sessionStorage.removeItem('draft')
  }
  updateType()

  // Someone who left without downloading can still get their code.
  const last = localStorage.getItem('lastCode')
  if (signedIn) localStorage.removeItem('lastCode')
  else if (last) void show(last, CLAIM)
}

function codesPage(list: HTMLElement) {
  const edit = $<HTMLDialogElement>('#edit')
  const remove = $<HTMLDialogElement>('#delete')
  const url = $<HTMLInputElement>('#url')
  const name = $<HTMLInputElement>('#name')
  let id = ''

  for (const item of list.querySelectorAll<HTMLElement>('li')) {
    const data = item.dataset
    void draw(data.short!, $('img', item), $('[data-png]', item), $('[data-svg]', item))

    item.querySelector('[data-edit]')?.addEventListener('click', () => {
      id = data.id!
      url.value = data.url!
      name.value = data.name!
      $('.error', edit).textContent = ''
      edit.showModal()
    })
    $('[data-delete]', item).addEventListener('click', () => {
      id = data.id!
      $('.error', remove).textContent = ''
      remove.showModal()
    })
    const details = $<HTMLDetailsElement>('details', item)
    details.addEventListener('toggle', async () => {
      const box = $('.days', details)
      if (!details.open || box.childElementCount) return
      try {
        const days: { day: string; count: number }[] = await api('GET', `/api/codes/${data.id}/scans`)
        const rows = days.map(({ day, count }) => {
          const row = document.createElement('p')
          row.textContent = `${new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}: ${count}`
          return row
        })
        if (rows.length) box.replaceChildren(...rows)
        else box.textContent = 'No scans yet.'
      } catch (error) {
        box.textContent = errorText((error as Error).message)
      }
    })
  }

  async function run(dialog: HTMLDialogElement, button: HTMLButtonElement, action: () => Promise<unknown>) {
    button.disabled = true
    try {
      await action()
      location.reload()
    } catch (error) {
      const code = (error as Error).message
      $('.error', dialog).textContent = code === 'limit' ? 'Only your oldest codes can be edited.' : errorText(code)
      button.disabled = false
    }
  }
  $('form', edit).addEventListener('submit', (event) => {
    event.preventDefault()
    const button = $<HTMLButtonElement>('button[type=submit]', edit)
    void run(edit, button, async () => {
      const link = normalizeLink(url.value, [])
      if (!link.ok) throw new Error(link.reason)
      await api('PATCH', `/api/codes/${id}`, { url: link.url, name: name.value })
    })
  })
  const confirm = $<HTMLButtonElement>('[data-confirm]', remove)
  confirm.addEventListener('click', () => void run(remove, confirm, () => api('DELETE', `/api/codes/${id}`)))
}

const form = document.querySelector<HTMLFormElement>('#make')
if (form) makePage(form)
const list = document.querySelector<HTMLElement>('.codes')
if (list) codesPage(list)
