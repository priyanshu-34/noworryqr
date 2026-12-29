import { normalizeLink } from '../lib/links'
import { api, errorText } from './api'
import { $ } from './dom'
import { printer } from './print'
import { draw } from './qr'

export function codesPage(items: NodeListOf<HTMLElement>) {
  const edit = $<HTMLDialogElement>('#edit')
  const remove = $<HTMLDialogElement>('#delete')
  const url = $<HTMLInputElement>('#url')
  const name = $<HTMLInputElement>('#name')
  const openPrint = printer()
  let path = ''

  for (const item of items) {
    const data = item.dataset
    if (data.text) void draw(data.text, $('img', item), $('[data-png]', item), $('[data-svg]', item))

    item.querySelector('[data-print]')?.addEventListener('click', () => openPrint($('[data-svg]', item)))
    item.querySelector('[data-edit]')?.addEventListener('click', () => {
      path = data.path!
      url.value = data.url!
      name.value = data.name!
      $('.error', edit).textContent = ''
      edit.showModal()
    })
    $('[data-delete]', item).addEventListener('click', () => {
      path = data.path!
      $('.error', remove).textContent = ''
      const fixed = 'fixed' in data
      $('[data-for=editable]', remove).hidden = fixed
      $('[data-for=fixed]', remove).hidden = !fixed
      remove.showModal()
    })
    const details = item.querySelector('details')
    details?.addEventListener('toggle', async () => {
      const box = $('.days', details)
      if (!details.open || box.childElementCount) return
      try {
        const days: { day: string; count: number }[] = await api('GET', `${data.path}/scans`)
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
      $('.error', dialog).textContent = code === 'limit' ? 'Only the first codes in your account can be edited.' : errorText(code)
      button.disabled = false
    }
  }
  $('form', edit).addEventListener('submit', (event) => {
    event.preventDefault()
    const button = $<HTMLButtonElement>('button[type=submit]', edit)
    void run(edit, button, async () => {
      const link = normalizeLink(url.value, [])
      if (!link.ok) throw new Error(link.reason)
      await api('PATCH', path, { url: link.url, name: name.value })
    })
  })
  const confirm = $<HTMLButtonElement>('[data-confirm]', remove)
  confirm.addEventListener('click', () => void run(remove, confirm, () => api('DELETE', path)))
}
