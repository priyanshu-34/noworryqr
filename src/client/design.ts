import { type Design, isPlain } from '../lib/design'
import { scansWell } from '../lib/payloads'
import { api, errorText } from './api'
import { $ } from './dom'
import { readLogo } from './qr'
import { testScan } from './scan'

const input = (id: string) => $<HTMLInputElement>(`#${id}`)

/** The fields in src/views/design.tsx. "changed" runs after each change. */
export function designFields(changed: () => unknown) {
  const swatches = document.querySelectorAll<HTMLElement>('[data-dark]')
  let logo: string | undefined

  const read = (): Design => {
    const frame = input('frame').value.trim()
    return { dark: input('dark').value, light: input('light').value, ...(logo && { logo }), ...(frame && { frame }) }
  }
  function update() {
    for (const swatch of swatches) swatch.setAttribute('aria-pressed', String(swatch.dataset.dark === input('dark').value))
    $('#remove-logo').hidden = !logo
    $('#remove-frame').hidden = !read().frame
  }
  function change() {
    update()
    changed()
  }
  function set(design: Design) {
    input('dark').value = design.dark
    input('light').value = design.light
    input('frame').value = design.frame ?? ''
    input('logo').value = ''
    logo = design.logo
    update()
  }

  for (const id of ['dark', 'light', 'frame']) input(id).addEventListener('input', change)
  for (const swatch of swatches) {
    swatch.addEventListener('click', () => {
      input('dark').value = swatch.dataset.dark!
      change()
    })
  }
  for (const word of document.querySelectorAll<HTMLElement>('[data-words]')) {
    word.addEventListener('click', () => {
      input('frame').value = word.dataset.words!
      change()
    })
  }
  $('#remove-frame').addEventListener('click', () => {
    input('frame').value = ''
    input('frame').focus()
    change()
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
    change()
  })
  $('#remove-logo').addEventListener('click', () => {
    logo = undefined
    input('logo').value = ''
    input('logo').focus()
    change()
  })
  update()
  return { read, set }
}

export const colourWarning = ({ dark, light }: Design) =>
  scansWell(dark, light) ? '' : 'Some phones may not read these colours. Use a dark code on a light background.'

/** A plain code needs no saved design. */
export const storeDesign = (path: string, design: Design, keepalive = false) =>
  isPlain(design) ? api('DELETE', path, undefined, keepalive) : api('PUT', path, design, keepalive)

/** Saves the design a moment after the last change, so dragging a colour sends one request. */
export function designSaver(note: (text: string) => void) {
  let waiting: { path: string; design: Design } | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let queue = Promise.resolve()

  function send(leaving = false) {
    clearTimeout(timer)
    if (!waiting) return
    const { path, design } = waiting
    waiting = undefined
    const save = () => storeDesign(path, design, leaving).then(
      () => { if (!waiting) note('Design saved in My codes.') },
      (error: Error) => note(`This design was not saved in My codes. ${errorText(error.message)}`),
    )
    // One at a time, so an older design never replaces a newer one.
    if (leaving) void save()
    else queue = queue.then(save)
  }
  addEventListener('pagehide', () => send(true))

  return (path: string, design: Design) => {
    if (waiting && waiting.path !== path) send()
    clearTimeout(timer)
    waiting = { path, design }
    timer = setTimeout(send, 800)
  }
}

const SCAN_TEST = {
  good: 'Scan test passed. Still try one print with your phone.',
  hard: 'Scan test: this code may be hard to read from far away. Print it larger, or use less text, stronger colours, or no logo or frame.',
  fails: 'Scan test failed. Phones may not read this code. Use a dark code on a light background, or remove the logo.',
}

/** Tests the code on screen, once someone stops dragging a colour. */
export function scanTester(img: HTMLImageElement) {
  const out = $('#scan-test')
  let timer: ReturnType<typeof setTimeout> | undefined

  async function test(text: string, design: Design) {
    const { src } = img
    let result = await testScan(img, text)
    // Our reader is better with weak colours than many phones are.
    if (result === 'good' && !scansWell(design.dark, design.light)) result = 'hard'
    if (img.src !== src) return
    out.textContent = SCAN_TEST[result]
    out.dataset.result = result
  }
  return (text: string, design: Design) => {
    clearTimeout(timer)
    out.textContent = ''
    timer = setTimeout(() => void test(text, design).catch(() => {}), 300)
  }
}
