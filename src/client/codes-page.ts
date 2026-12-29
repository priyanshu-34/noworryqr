import { type Design, PLAIN } from '../lib/design'
import { normalizeLink } from '../lib/links'
import { api, errorText } from './api'
import { colourWarning, designFields, scanTester, storeDesign } from './design'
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

  const restyle = $<HTMLDialogElement>('#design')
  const testScan = scanTester($('#design-qr'))
  const fields = designFields(() => void preview())
  let styled: HTMLElement

  async function preview() {
    const design = fields.read()
    const message = $('#design-message')
    message.textContent = colourWarning(design)
    try {
      await draw(styled.dataset.text!, $('#design-qr'), design)
      testScan(styled.dataset.text!, design)
    } catch (error) {
      message.textContent = errorText((error as Error).message)
    }
  }
  const load = async (item: HTMLElement): Promise<Design> =>
    'designed' in item.dataset ? api('GET', item.dataset.design!) : PLAIN
  async function show(item: HTMLElement) {
    const design = await load(item).catch(() => {
      $('#message').textContent = 'Some designs could not be loaded, so those codes look plain. Reload the page to try again.'
      return PLAIN
    })
    await draw(item.dataset.text!, $('img', item), design, { png: $('[data-png]', item), svg: $('[data-svg]', item) })
  }
  // Each saved design is one request, so it waits until its code is near the screen.
  const near = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue
      near.unobserve(target)
      void show(target as HTMLElement)
    }
  }, { rootMargin: '400px' })

  for (const item of items) {
    const data = item.dataset
    if (data.text) {
      if ('designed' in data) near.observe(item)
      else void show(item)
    }

    item.querySelector('[data-print]')?.addEventListener('click', () => openPrint($('[data-svg]', item), $('img', item)))
    item.querySelector('[data-restyle]')?.addEventListener('click', async () => {
      try {
        fields.set(await load(item))
      } catch (error) {
        $('#message').textContent = errorText((error as Error).message)
        return
      }
      styled = item
      $('.error', restyle).textContent = ''
      restyle.showModal()
      void preview()
    })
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
  $('form', restyle).addEventListener('submit', (event) => {
    event.preventDefault()
    const design = fields.read()
    void run(restyle, $<HTMLButtonElement>('button[type=submit]', restyle), async () => {
      // Stops a design that cannot be drawn, such as a logo on a code with too much text.
      await draw(styled.dataset.text!, $('#design-qr'), design)
      await storeDesign(styled.dataset.design!, design)
    })
  })
  const confirm = $<HTMLButtonElement>('[data-confirm]', remove)
  confirm.addEventListener('click', () => void run(remove, confirm, () => api('DELETE', path)))
}
