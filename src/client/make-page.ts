import { normalizeLink, parseLink } from '../lib/links'
import { contact, scansWell, whatsapp, wifi } from '../lib/payloads'
import { api, errorText } from './api'
import { $ } from './dom'
import { printer } from './print'
import { draw, readLogo } from './qr'
import { testScan } from './scan'
import { getToken, resetCheck, startCheck } from './turnstile'

/** Without "after", the page offers to sign in and keep the code. "save" is set on fixed codes. */
type Shown = { text: string; label: string; after?: string; save?: { kind: string; title: string } }

const SCAN_TEST = {
  good: 'Scan test passed. Still try one print with your phone.',
  hard: 'Scan test: this code may be hard to read from far away. Print it larger, or use less text, stronger colours, or no logo or frame.',
  fails: 'Scan test failed. Phones may not read this code. Use a dark code on a light background, or remove the logo.',
}

class FieldError extends Error {
  constructor(reason: string, readonly field: string) {
    super(reason)
  }
}

const FIXED = 'It works without us, but it cannot be changed.'

const input = (id: string) => $<HTMLInputElement>(`#${id}`)
const value = (id: string) => input(id).value

/** Codes that are made in the browser. What people type here is sent to us only when they are signed in, to save it. */
const LOCAL: Record<string, () => Shown> = {
  wifi() {
    const result = wifi({ ssid: value('ssid'), password: value('password'), open: input('open').checked, hidden: input('hidden-network').checked })
    if (!result.ok) throw new FieldError(result.reason, result.field)
    return { text: result.text, label: `the WiFi network ${value('ssid')}`, after: `${FIXED} If the WiFi name or password changes, make a new code.`, save: { kind: 'wifi', title: value('ssid') } }
  },
  contact() {
    const result = contact({
      first: value('first'), last: value('last'), company: value('company'),
      phone: value('phone'), email: value('email'), website: value('website'),
    })
    if (!result.ok) throw new FieldError(result.reason, result.field)
    const title = `${value('first')} ${value('last')}`.trim()
    return { text: result.text, label: `the contact ${title}`, after: FIXED, save: { kind: 'contact', title } }
  },
  whatsapp() {
    const result = whatsapp({ phone: value('wa-phone'), message: value('wa-message') })
    if (!result.ok) throw new FieldError(result.reason, result.field)
    return { text: result.text, label: `a WhatsApp chat with ${value('wa-phone').trim()}`, after: FIXED, save: { kind: 'whatsapp', title: value('wa-phone') } }
  },
}

export function makePage(form: HTMLFormElement) {
  const signedIn = document.body.dataset.user === 'yes'
  const [url, name] = [input('url'), input('name')]
  const message = $('#message')
  const button = $<HTMLButtonElement>('button[type=submit]', form)
  const chosen = (group: string) => (form.elements.namedItem(group) as RadioNodeList).value
  const editable = () => chosen('kind') === 'link' && chosen('type') === 'editable'

  const frame = () => value('frame').trim()

  let shown: Shown | undefined
  let logo: string | undefined
  let testTimer: ReturnType<typeof setTimeout> | undefined

  async function show(next: Shown) {
    const words = frame()
    await draw(next.text, $('#qr'), $('#png'), $('#svg'), { dark: value('dark'), light: value('light'), logo, frame: words })
    shown = next
    $<HTMLImageElement>('#qr').alt = `QR code that holds ${next.label}${words && `, in a frame that says ${words}`}`
    $('#holds').textContent = `This code holds ${next.label}`
    $('#after').textContent = next.after ?? ''
    $('#claim').hidden = !!next.after
    $('#sample').hidden = true
    $('#qr').hidden = false
    $('#ready').hidden = false
    clearTimeout(testTimer)
    $('#scan-test').textContent = ''
    // Waits until someone stops dragging a colour.
    testTimer = setTimeout(() => void test(next).catch(() => {}), 300)
  }

  async function test({ text }: Shown) {
    const src = $<HTMLImageElement>('#qr').src
    let result = await testScan($('#qr'), text)
    // Our reader is better with weak colours than many phones are.
    if (result === 'good' && !scansWell(value('dark'), value('light'))) result = 'hard'
    if ($<HTMLImageElement>('#qr').src !== src) return
    $('#scan-test').textContent = SCAN_TEST[result]
    $('#scan-test').dataset.result = result
  }
  const openPrint = printer()
  $('#print-code').addEventListener('click', () => {
    const { naturalWidth, naturalHeight } = $<HTMLImageElement>('#qr')
    openPrint($('#svg'), naturalHeight / naturalWidth || 1)
  })

  /** The code on screen stays usable when saving fails. */
  async function save(code: Shown) {
    const note = await api('POST', '/api/saved', { ...code.save, text: code.text })
      .then(() => 'Saved in My codes.', (error: Error) => `This code works, but it was not saved in My codes. ${errorText(error.message)}`)
    code.after += ` ${note}`
    if (shown === code) $('#after').textContent = code.after!
  }

  async function makeLink(): Promise<Shown> {
    const link = editable() ? normalizeLink(url.value, []) : parseLink(url.value)
    if (!link.ok) throw new FieldError(link.reason, 'url')
    if (!editable()) return { text: link.url, label: link.url, after: `This code holds your link directly. ${FIXED}`, save: { kind: 'link', title: link.url } }
    button.textContent = 'Creating…'
    const botToken = await getToken(form)
    const code = await api('POST', '/api/codes', { url: link.url, name: name.value, botToken }).finally(resetCheck)
    if (!code.owned) localStorage.setItem('lastCode', code.shortUrl)
    const after = code.owned ? 'Saved in My codes. You can change its link there at any time.' : undefined
    return { text: code.shortUrl, label: code.shortUrl, after }
  }

  function updateFields() {
    for (const part of form.querySelectorAll<HTMLElement>('[data-kind]')) part.hidden = part.dataset.kind !== chosen('kind')
    $('#name-field').hidden = !editable()
    $('#password-field').hidden = input('open').checked
    message.textContent = ''
  }
  form.addEventListener('change', updateFields)
  // Only editable codes need the bot check, so other types never load it.
  for (const field of [url, name]) field.addEventListener('focus', () => editable() && void startCheck(form).catch(() => {}))

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (button.disabled) return
    button.disabled = true
    message.textContent = ''
    form.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'))
    try {
      const make = LOCAL[chosen('kind')] ?? makeLink
      const made = await make()
      await show(made)
      if (innerWidth <= 860) $('#result').scrollIntoView({ block: 'start' })
      if (signedIn && made.save) await save(made)
    } catch (error) {
      const code = (error as Error).message
      if (code === 'login_required') {
        sessionStorage.setItem('draft', JSON.stringify({ url: url.value, name: name.value }))
        $<HTMLDialogElement>('#login').showModal()
      } else {
        message.textContent = errorText(code)
        const field = error instanceof FieldError ? error.field : ['invalid', 'scheme', 'shortener', 'own', 'too_long', 'unsafe'].includes(code) && 'url'
        if (field) {
          input(field).setAttribute('aria-invalid', 'true')
          input(field).focus()
        }
      }
    } finally {
      button.disabled = false
      button.textContent = 'Create QR code'
    }
  })

  const swatches = document.querySelectorAll<HTMLElement>('[data-dark]')
  // The design changes the code on screen. It never makes a new code.
  async function redesign() {
    const design = $('#design-message')
    const [dark, light] = [value('dark'), value('light')]
    const plain = dark === '#000000' && light === '#ffffff' && !logo && !frame()
    if (!scansWell(dark, light)) design.textContent = 'Some phones may not read these colours. Use a dark code on a light background.'
    else design.textContent = plain ? '' : 'We do not save colours, logos or frames, so download your code before you leave.'
    for (const swatch of swatches) swatch.setAttribute('aria-pressed', String(swatch.dataset.dark === dark))
    $('#remove-logo').hidden = !logo
    $('#remove-frame').hidden = !frame()
    try {
      if (shown) await show(shown)
    } catch (error) {
      design.textContent = errorText((error as Error).message)
    }
  }
  for (const id of ['dark', 'light', 'frame']) input(id).addEventListener('input', redesign)
  for (const swatch of swatches) {
    swatch.addEventListener('click', () => {
      input('dark').value = swatch.dataset.dark!
      void redesign()
    })
  }
  for (const word of document.querySelectorAll<HTMLElement>('[data-words]')) {
    word.addEventListener('click', () => {
      input('frame').value = word.dataset.words!
      void redesign()
    })
  }
  $('#remove-frame').addEventListener('click', () => {
    input('frame').value = ''
    input('frame').focus()
    void redesign()
  })
  input('logo').addEventListener('change', async () => {
    const file = input('logo').files?.[0]
    if (!file) return
    try {
      logo = await readLogo(file)
    } catch {
      input('logo').value = ''
      $('#design-message').textContent = 'We could not read this picture. Use a PNG, JPG or WebP file.'
      return
    }
    await redesign()
  })
  $('#remove-logo').addEventListener('click', () => {
    logo = undefined
    input('logo').value = ''
    input('logo').focus()
    void redesign()
  })

  // Puts back the typed link after signing in.
  const draft = JSON.parse(sessionStorage.getItem('draft') ?? 'null')
  if (draft) {
    url.value = draft.url
    name.value = draft.name
    sessionStorage.removeItem('draft')
  }
  updateFields()
  void redesign()

  // Someone who left without downloading can still get their code.
  const last = localStorage.getItem('lastCode')
  if (last && !signedIn) void show({ text: last, label: last })
}
