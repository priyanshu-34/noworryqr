import { normalizeLink } from '../lib/links'
import { api, errorText } from './api'
import { $ } from './dom'
import { draw } from './qr'

export function codesPage(list: HTMLElement) {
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
      await api('PATCH', `/api/codes/${id}`, { url: link.url, name: name.value })
    })
  })
  const confirm = $<HTMLButtonElement>('[data-confirm]', remove)
  confirm.addEventListener('click', () => void run(remove, confirm, () => api('DELETE', `/api/codes/${id}`)))
}
