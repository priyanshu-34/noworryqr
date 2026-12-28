import { normalizeLink, parseLink } from '../lib/links'
import { api, errorText } from './api'
import { $ } from './dom'
import { draw } from './qr'
import { getToken, resetCheck, startCheck } from './turnstile'

export function makePage(form: HTMLFormElement) {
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
        const code = await api('POST', '/api/codes', { url: link.url, name: name.value, botToken }).finally(resetCheck)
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
