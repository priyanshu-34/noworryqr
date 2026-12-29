import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

const submit = (page: Page) => page.getByRole('button', { name: 'Create QR code' }).click()
const pick = (page: Page, kind: string) => page.getByRole('radio', { name: kind, exact: true }).check()
const setColor = (page: Page, label: string, value: string) => page.getByLabel(label).fill(value)

/** Reads the code only as phones that need dark on light do. */
function decode(file: Buffer) {
  const png = PNG.sync.read(file)
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: 'dontInvert' })?.data
}
async function download(page: Page, type: 'PNG' | 'SVG') {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: `Download ${type}` }).click()])
  return readFileSync(await file.path())
}
async function decodeSvg(page: Page) {
  const svg = (await download(page, 'SVG')).toString()
  const other = await page.context().newPage()
  await other.setViewportSize({ width: 900, height: 900 })
  await other.setContent(`<style>body{margin:0}svg{width:900px;height:900px;display:block}</style>${svg}`)
  const picture = await other.screenshot()
  await other.close()
  return decode(picture)
}
/** A solid square, the hardest case for a scanner. */
function logoFile(name = 'logo.png') {
  const png = new PNG({ width: 300, height: 300 })
  for (let i = 0; i < png.data.length; i += 4) png.data.set([200, 20, 60, 255], i)
  return { name, mimeType: 'image/png', buffer: PNG.sync.write(png) }
}
const openDesign = (page: Page) => page.getByText('More colours').click()

test('WiFi, contact and WhatsApp codes stay in the browser', async ({ page }) => {
  const outside: string[] = []
  page.on('request', (r) => { if (/\/api\/|challenges\.cloudflare/.test(r.url())) outside.push(r.url()) })
  await page.goto('/')

  await pick(page, 'WiFi')
  await submit(page)
  await expect(page.getByRole('alert')).toContainText('WiFi name')
  await expect(page.getByLabel('WiFi name')).toBeFocused()
  await page.getByLabel('WiFi name').fill('Cafe; "Blue"')
  await page.getByLabel('WiFi password').fill('p;a:s,s\\word')
  await submit(page)
  await expect(page.locator('#holds')).toHaveText('This code holds the WiFi network Cafe; "Blue"')
  expect(decode(await download(page, 'PNG'))).toBe('WIFI:T:WPA;S:Cafe\\; \\"Blue\\";P:p\\;a\\:s\\,s\\\\word;;')
  expect(await page.content()).not.toContain('s,s\\word')
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).toBe('[{},{}]')

  await page.getByLabel('This network has no password').check()
  await expect(page.getByLabel('WiFi password')).toBeHidden()

  await pick(page, 'Contact')
  await page.getByLabel('First name').fill('आशा')
  await page.getByLabel(/^Phone/).fill('+91 98765 43210')
  await submit(page)
  await expect(page.locator('#holds')).toHaveText('This code holds the contact आशा')
  expect(decode(await download(page, 'PNG'))).toContain('FN:आशा\r\nTEL;TYPE=CELL:+919876543210')

  await pick(page, 'WhatsApp')
  await page.getByLabel(/^WhatsApp number/).fill('98765 43210')
  await submit(page)
  await expect(page.getByRole('alert')).toContainText('country code')
  await page.getByLabel(/^WhatsApp number/).fill('+91 98765 43210')
  await page.getByLabel(/^First message/).fill('Hi & hello')
  await submit(page)
  await expect(page.locator('#holds')).toContainText('WhatsApp chat')
  expect(decode(await download(page, 'PNG'))).toBe('https://wa.me/919876543210?text=Hi%20%26%20hello')
  expect(outside).toEqual([])
})

for (const [size, link] of [['short', 'https://shop.com/a'], ['long', `https://shop.com/${'menu-'.repeat(80)}`]] as const) {
  test(`a ${size} code with colours and a logo can be scanned`, async ({ page }) => {
    await page.goto('/')
    await page.getByText('Holds your link directly').click()
    await page.getByRole('textbox', { name: 'Your link' }).fill(link)
    await submit(page)
    await expect(page.locator('#ready')).toBeVisible()
    const plain = await page.locator('#qr').getAttribute('src')
    await openDesign(page)
    await setColor(page, 'Code colour', '#0b3d91')
    await setColor(page, 'Background', '#ffe600')
    await page.getByLabel('Add logo').setInputFiles(logoFile())
    await expect(page.getByRole('button', { name: 'Remove logo' })).toBeVisible()
    await expect.poll(async () => (await download(page, 'SVG')).toString()).toContain('<image')
    expect(decode(await download(page, 'PNG'))).toBe(link)
    expect(await decodeSvg(page)).toBe(link)
    if (size === 'short') await page.screenshot({ path: 'test-results/design.png', fullPage: true })

    await page.getByRole('button', { name: 'Remove logo' }).click()
    await setColor(page, 'Code colour', '#000000')
    await setColor(page, 'Background', '#ffffff')
    await expect(page.locator('#qr')).toHaveAttribute('src', plain!)
  })
}

for (const [size, link] of [['short', 'https://shop.com/a'], ['long', `https://shop.com/${'menu-'.repeat(80)}`]] as const) {
  test(`a ${size} code in a frame can be scanned and printed`, async ({ page }) => {
    await page.goto('/')
    await page.getByText('Holds your link directly').click()
    await page.getByRole('textbox', { name: 'Your link' }).fill(link)
    await submit(page)
    await expect(page.locator('#ready')).toBeVisible()
    const picture = page.locator('#qr')
    const plain = await picture.getAttribute('src')

    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await expect(page.getByLabel('Frame text')).toHaveValue('Menu')
    await expect(picture).toHaveAttribute('alt', /in a frame that says Menu$/)
    await expect(page.locator('#design-message')).toContainText('We do not save')
    await page.getByLabel('Frame text').fill('मेन्यू <b>&"देखें')
    await page.getByRole('button', { name: 'Green' }).click()
    await expect(picture).toHaveAttribute('alt', /<b>&"देखें$/)
    // A frame makes a very full code a little smaller, so the app may say that it is harder to read.
    await expect(page.locator('#scan-test')).toContainText(size === 'short' ? 'Scan test passed' : /passed|hard to read/)
    const png = PNG.sync.read(await download(page, 'PNG'))
    expect([png.width, png.height]).toEqual([1106, 1270])
    expect(decode(await download(page, 'PNG'))).toBe(link)
    expect(await decodeSvg(page)).toBe(link)
    expect((await download(page, 'SVG')).toString()).not.toContain('<b>')
    if (size === 'short') await page.locator('#result').screenshot({ path: 'test-results/frame.png' })

    await page.getByRole('button', { name: 'Print', exact: true }).click()
    await page.locator('#print-size').selectOption('5')
    await expect(page.locator('#print-fit')).toHaveText('12 fit on one A4 page.')
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Remove frame' }).click()
    await expect(page.getByRole('button', { name: 'Remove frame' })).toBeHidden()
    await page.getByRole('button', { name: 'Black' }).click()
    await expect(picture).toHaveAttribute('src', plain!)
    await expect(page.locator('#design-message')).toBeEmpty()
  })
}

test('the design warns about bad colours, bad pictures and too much text', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Holds your link directly').click()
  await page.getByRole('textbox', { name: 'Your link' }).fill(`https://shop.com/${'x'.repeat(1600)}`)
  await submit(page)
  await expect(page.locator('#ready')).toBeVisible()
  await openDesign(page)
  const status = page.locator('#design-message')
  await setColor(page, 'Code colour', '#ffe600')
  await expect(status).toContainText('Some phones may not read these colours')
  await setColor(page, 'Code colour', '#000000')
  await expect(status).toBeEmpty()
  await page.getByLabel('Add logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') })
  await expect(status).toContainText('could not read this picture')
  await page.getByLabel('Add logo').setInputFiles(logoFile())
  await expect(status).toContainText('too much text for a code with a logo')
})

test('changing the design never makes another editable code', async ({ page }) => {
  let posts = 0
  page.on('request', (r) => { if (r.url().endsWith('/api/codes') && r.method() === 'POST') posts++ })
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Your link' }).fill('shop.com/design')
  await submit(page)
  await expect(page.locator('#ready')).toBeVisible({ timeout: 20_000 })
  const before = decode(await download(page, 'PNG'))
  await openDesign(page)
  await setColor(page, 'Code colour', '#0b3d91')
  await page.getByLabel('Add logo').setInputFiles(logoFile())
  await expect(page.getByRole('button', { name: 'Remove logo' })).toBeVisible()
  await expect.poll(async () => (await download(page, 'SVG')).toString()).toContain('<image')
  expect(decode(await download(page, 'PNG'))).toBe(before)
  expect(posts).toBe(1)
})

test('a colour button sets the colour, and says that it is not saved', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Black' })).toHaveAttribute('aria-pressed', 'true')
  await pick(page, 'WiFi')
  await page.getByLabel('WiFi name').fill('Cafe')
  await page.getByLabel('This network has no password').check()
  await submit(page)
  await page.getByRole('button', { name: 'Green' }).click()
  await expect(page.getByRole('button', { name: 'Green' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#design-message')).toContainText('We do not save colours')
  await expect.poll(async () => (await download(page, 'SVG')).toString()).toContain('#0a6b4b')
  expect(decode(await download(page, 'PNG'))).toContain('S:Cafe')
})

test('every type fits a 360 px wide phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  await openDesign(page)
  for (const kind of ['WiFi', 'Contact', 'WhatsApp', 'Link']) {
    await pick(page, kind)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), kind).toBe(360)
    await page.screenshot({ path: `test-results/phone-${kind}.png` })
  }
})

test('signed in, a fixed code is saved in My codes, and a failed save still gives the code', async ({ page }) => {
  await page.goto('/login?next=/codes')
  await expect(page.getByRole('heading', { name: 'My codes' })).toBeVisible()
  await page.evaluate(async () => {
    for (const item of document.querySelectorAll<HTMLElement>('.codes > li')) await fetch(item.dataset.path!, { method: 'DELETE' })
  })
  await page.goto('/')
  await pick(page, 'WiFi')
  await expect(page.getByText('Your WiFi details are saved in your account')).toBeVisible()
  await page.getByLabel('WiFi name').fill('Cafe')
  await page.getByLabel('WiFi password').fill('espresso1')
  await submit(page)
  await expect(page.locator('#after')).toContainText('Saved in My codes.')
  await page.getByRole('button', { name: 'Blue' }).click()
  await expect(page.locator('#after')).toContainText('Saved in My codes.')

  await page.route('**/api/saved', (route) => route.fulfill({ status: 500, body: '{}' }))
  await page.getByLabel('WiFi name').fill('Other')
  await submit(page)
  await expect(page.locator('#after')).toContainText('was not saved')
  expect(decode(await download(page, 'PNG'))).toContain('S:Other')

  await page.goto('/codes')
  await expect(page.getByRole('heading', { name: 'Cafe' })).toBeVisible()
  await expect(page.locator('.codes > li')).toHaveCount(1)
  await expect(page.getByText('espresso1')).toHaveCount(0)
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'PNG' }).click()])
  expect(decode(readFileSync(await file.path()))).toBe('WIFI:T:WPA;S:Cafe;P:espresso1;;')
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Printed copies keep working.')).toBeVisible()
  await expect(page.getByText('will see an error')).toBeHidden()
  await page.getByRole('button', { name: 'Delete code' }).click()
  await expect(page.getByText('You have no codes yet.')).toBeVisible()
})

/** Random dots, which make the largest possible file. */
function photo() {
  const png = new PNG({ width: 300, height: 200 })
  for (let i = 0; i < png.data.length; i++) png.data[i] = i % 4 === 3 ? 255 : Math.floor(Math.random() * 256)
  return { name: 'photo.png', mimeType: 'image/png', buffer: PNG.sync.write(png) }
}
async function emptyAccount(page: Page) {
  await page.goto('/login?next=/codes')
  await expect(page.getByRole('heading', { name: 'My codes' })).toBeVisible()
  await page.evaluate(async () => {
    for (const item of document.querySelectorAll<HTMLElement>('.codes > li')) await fetch(item.dataset.path!, { method: 'DELETE' })
  })
}
async function downloadFrom(page: Page, name: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name, exact: true }).click()])
  return readFileSync(await file.path())
}

test('signed in, the design is saved with the code and can be changed in My codes', async ({ page }) => {
  await emptyAccount(page)
  await page.goto('/')
  await pick(page, 'WiFi')
  await page.getByLabel('WiFi name').fill('Cafe')
  await page.getByLabel('This network has no password').check()
  await submit(page)
  await expect(page.locator('#after')).toContainText('Saved in My codes.')
  await page.getByRole('button', { name: 'Green' }).click()
  await page.getByLabel('Add logo').setInputFiles(photo())
  await page.getByLabel('Frame text').fill('Join us')
  const note = page.locator('#design-message')
  await expect(note).toHaveText('Design saved in My codes.')

  // Leaving at once still saves the last change.
  await page.getByLabel('Frame text').fill('Free WiFi')
  await page.goto('/codes')
  await page.waitForTimeout(500)
  await page.reload()
  const picture = page.locator('.codes img')
  await expect(picture).toHaveAttribute('src', /^data/)
  const png = await downloadFrom(page, 'PNG')
  expect(PNG.sync.read(png).height).toBe(1270)
  expect(decode(png)).toBe('WIFI:T:nopass;S:Cafe;;')
  const svg = (await downloadFrom(page, 'SVG')).toString()
  expect(svg).toContain('#0a6b4b')
  expect(svg.match(/data:image\/\w+/g)).toEqual(['data:image/png', 'data:image/png'])

  await page.getByRole('button', { name: 'Design' }).click()
  const dialog = page.getByRole('dialog', { name: 'Design' })
  await expect(dialog.getByLabel('Frame text')).toHaveValue('Free WiFi')
  await expect(dialog.getByRole('button', { name: 'Green' })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.locator('#scan-test')).not.toBeEmpty()
  await page.screenshot({ path: 'test-results/design-dialog.png' })
  await dialog.getByRole('button', { name: 'Remove logo' }).click()
  await dialog.getByRole('button', { name: 'Remove frame' }).click()
  await dialog.getByRole('button', { name: 'Black' }).click()
  await dialog.getByRole('button', { name: 'Save design' }).click()
  await expect(dialog).toBeHidden()
  await expect(picture).toHaveAttribute('src', /^data/)
  await expect(page.locator('[data-designed]')).toHaveCount(0)
  expect(PNG.sync.read(await downloadFrom(page, 'PNG')).height).toBe(1024)
})

test('the design of a code made without login moves into the account', async ({ page }) => {
  await emptyAccount(page)
  await page.context().clearCookies()
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Your link' }).fill('shop.com/first')
  await submit(page)
  await expect(page.locator('#ready')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(page.locator('#design-message')).toContainText('Sign in to keep this design')
  await page.reload()
  await expect(page.getByLabel('Frame text')).toHaveValue('Menu')
  await expect(page.locator('#qr')).toHaveAttribute('alt', /says Menu$/)

  await page.goto('/login?next=/codes')
  await expect(page.locator('[data-designed] img')).toHaveAttribute('src', /^data/)
  expect(PNG.sync.read(await downloadFrom(page, 'PNG')).height).toBe(1270)
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
})
