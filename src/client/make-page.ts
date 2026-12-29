import { isPlain } from '../lib/design'
import { normalizeLink, parseLink } from '../lib/links'
import { contact, whatsapp, wifi } from '../lib/payloads'
import { api, errorText } from './api'
import { colourWarning, designFields, designSaver, scanTester } from './design'
import { $ } from './dom'
import { printer } from './print'
import { draw } from './qr'
import { getToken, resetCheck, startCheck } from './turnstile'

/** Without "after", the page offers to sign in and keep the code. "save" is set on fixed codes, and "design" on codes in the account. */
type Shown = { text: string; label: string; after?: string; design?: string; save?: { kind: string; title: string } }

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

  const picture = $<HTMLImageElement>('#qr')
  const testScan = scanTester(picture)
  const fields = designFields(() => redesign())
  const saveDesign = designSaver((note) => {
    $('#design-message').textContent = `${colourWarning(fields.read())} ${note}`.trim()
  })

  let shown: Shown | undefined

  async function show(next: Shown) {
    const design = fields.read()
    await draw(next.text, picture, design, { png: $('#png'), svg: $('#svg') })
    shown = next
    picture.alt = `QR code that holds ${next.label}${design.frame ? `, in a frame that says ${design.frame}` : ''}`
    $('#holds').textContent = `This code holds ${next.label}`
    $('#after').textContent = next.after ?? ''
    $('#claim').hidden = !!next.after
    $('#sample').hidden = true
    picture.hidden = false
    $('#ready').hidden = false
    testScan(next.text, design)
  }

  /** Keeps the design with the code on screen: in the account, or in this browser until someone signs in. */
  function keepDesign() {
    if (shown?.design) saveDesign(shown.design, fields.read())
    else if (shown && !shown.after) localStorage.setItem('lastDesign', JSON.stringify(fields.read()))
  }

  function designNote() {
    const design = fields.read()
    const warning = colourWarning(design)
    if (warning || signedIn || isPlain(design)) return warning
    return shown && !shown.after
      ? 'Sign in to keep this design with your code, or download the code before you leave.'
      : 'We do not save colours, logos or frames, so download your code before you leave.'
  }
  const openPrint = printer()
  $('#print-code').addEventListener('click', () => openPrint($('#svg'), picture))

  /** The code on screen stays usable when saving fails. */
  async function save(code: Shown) {
    const note = await api('POST', '/api/saved', { ...code.save, text: code.text })
      .then(({ id }) => {
        code.design = `/api/designs/${id}`
        return 'Saved in My codes.'
      }, (error: Error) => `This code works, but it was not saved in My codes. ${errorText(error.message)}`)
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
    if (!code.owned) {
      localStorage.setItem('lastCode', code.shortUrl)
      localStorage.removeItem('lastDesign')
    }
    const after = code.owned ? 'Saved in My codes. You can change its link there at any time.' : undefined
    return { text: code.shortUrl, label: code.shortUrl, after, ...(code.owned && { design: `/api/designs/${code.id}` }) }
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
      // A plain design here must not remove one that the same code already has.
      if (!isPlain(fields.read())) keepDesign()
      $('#design-message').textContent = designNote()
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

  // The design changes the code on screen. It never makes a new code.
  async function redesign() {
    $('#design-message').textContent = designNote()
    if (!shown) return
    try {
      await show(shown)
      keepDesign()
    } catch (error) {
      $('#design-message').textContent = errorText((error as Error).message)
    }
  }

  // Puts back the typed link after signing in.
  const draft = JSON.parse(sessionStorage.getItem('draft') ?? 'null')
  if (draft) {
    url.value = draft.url
    name.value = draft.name
    sessionStorage.removeItem('draft')
  }
  updateFields()
  $('#design-message').textContent = designNote()

  // Someone who left without downloading can still get their code.
  const last = localStorage.getItem('lastCode')
  if (last && !signedIn) {
    const design = localStorage.getItem('lastDesign')
    if (design) fields.set(JSON.parse(design))
    void show({ text: last, label: last }).then(() => { $('#design-message').textContent = designNote() })
  }
}
