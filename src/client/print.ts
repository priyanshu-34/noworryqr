import { copiesPerPage } from '../lib/print'
import { $ } from './dom'

/** Asks for a size and a number of copies, then opens the browser's own print window. */
export function printer() {
  const dialog = $<HTMLDialogElement>('#print')
  const size = $<HTMLSelectElement>('#print-size')
  const copies = $<HTMLInputElement>('#print-copies')
  let picture = ''
  let tall = 1

  const fillPage = () => {
    copies.value = String(copiesPerPage(Number(size.value), tall))
    $('#print-fit').textContent = `${copies.value} fit on one A4 page.`
  }
  size.addEventListener('change', fillPage)
  $('form', dialog).addEventListener('submit', async (event) => {
    event.preventDefault()
    document.querySelector('#sheet')?.remove()
    const sheet = document.createElement('div')
    sheet.id = 'sheet'
    sheet.style.setProperty('--size', `${size.value}cm`)
    sheet.style.setProperty('--tall', String(tall))
    const count = Math.min(500, Math.max(1, Math.floor(Number(copies.value)) || 1))
    const images = Array.from({ length: count }, () => Object.assign(new Image(), { src: picture, alt: '' }))
    sheet.append(...images)
    document.body.append(sheet)
    await Promise.all(images.map((image) => image.decode()))
    dialog.close()
    print()
    // Some phones go on before printing ends, so the sheet stays until the next touch.
    addEventListener('pointerdown', () => sheet.remove(), { once: true })
  })

  return (link: HTMLAnchorElement, { naturalWidth, naturalHeight }: HTMLImageElement) => {
    picture = link.href
    tall = naturalHeight / naturalWidth || 1
    fillPage()
    dialog.showModal()
  }
}
