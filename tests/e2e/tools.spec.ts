import { expect, type Page, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import QRCode from 'qrcode'

const picture = async (text: string) => ({ name: 'code.png', mimeType: 'image/png', buffer: await QRCode.toBuffer(text, { width: 700 }) })
const solid = (color: number[]) => {
  const png = new PNG({ width: 300, height: 300 })
  for (let i = 0; i < png.data.length; i += 4) png.data.set([...color, 255], i)
  return { name: 'x.png', mimeType: 'image/png', buffer: PNG.sync.write(png) }
}
async function fixedCode(page: Page, link: string) {
  await page.goto('/')
  await page.getByText('Holds your link directly').click()
  await page.getByRole('textbox', { name: 'Your link' }).fill(link)
  await page.getByRole('button', { name: 'Create QR code' }).click()
  await expect(page.locator('#ready')).toBeVisible()
}

test('the scan test tells good codes from bad ones', async ({ page }) => {
  await fixedCode(page, 'https://shop.com/menu')
  const result = page.locator('#scan-test')
  await expect(result).toContainText('Scan test passed')
  for (const colour of ['Green', 'Blue', 'Red', 'Purple']) {
    await page.getByRole('button', { name: colour }).click()
    await expect(page.locator('#qr')).toBeVisible()
    await expect(result, colour).toBeEmpty()
    await expect(result, colour).toContainText('Scan test passed')
  }
  await page.getByLabel('Add logo').setInputFiles(solid([200, 20, 60]))
  await expect(page.getByRole('button', { name: 'Remove logo' })).toBeVisible()
  await expect(result).toBeEmpty()
  await expect(result).toContainText('Scan test passed')

  await page.getByText('More colours').click()
  await page.getByLabel('Background').fill('#5b3a9b')
  await expect(result).toContainText('Scan test failed')
  await page.getByLabel('Code colour').fill('#ffffff')
  await expect(result).toContainText('Scan test failed')
  await page.getByLabel('Background').fill('#cccccc')
  await page.getByLabel('Code colour').fill('#888888')
  await expect(result).not.toBeEmpty()
  await expect(result).not.toContainText('passed')
  await expect(page.getByRole('link', { name: 'Download PNG' })).toBeEnabled()
})

test('the scan test warns about a very full code', async ({ page }) => {
  await fixedCode(page, `https://shop.com/${'menu-'.repeat(280)}`)
  await expect(page.locator('#scan-test')).toContainText('hard to read from far away')
})

test('the checker says what a code depends on, and sends nothing', async ({ page }) => {
  const sent: string[] = []
  await page.goto('/will-this-qr-code-die')
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !/\/(reader.js|icon.svg)$/.test(r.url())) sent.push(r.url()) })
  const title = page.locator('#verdict-title')
  const upload = async (text: string) => page.getByLabel('Choose a picture').setInputFiles(await picture(text))

  await upload('https://qrco.de/bcXYZ1')
  await expect(title).toHaveText('Yes, this code can die.')
  await expect(page.locator('#verdict')).toContainText('https://qrco.de/bcXYZ1')
  await upload('https://myshop.com/menu')
  await expect(title).toHaveText('No, if myshop.com is your own website.')
  await upload('http://s.localhost:8787/Ab3xK9p')
  await expect(title).toHaveText('It needs us to keep running.')
  await upload('https://go.shop.com/Ab3xK9p')
  await expect(title).toContainText('Maybe')
  await upload('WIFI:T:WPA;S:Cafe;P:espresso1;;')
  await expect(title).toContainText('nobody can switch this code off')
  await expect(page.getByText('espresso1')).toHaveCount(0)
  await page.getByLabel('Choose a picture').setInputFiles(solid([250, 250, 250]))
  await expect(title).toContainText('could not find a QR code')
  await page.getByLabel('Choose a picture').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('no') })
  await expect(title).toContainText('could not read this file')
  expect(sent).toEqual([])
})

test('the checker reads a tilted code in a large, dim photo', async ({ page }) => {
  const code = `data:image/png;base64,${(await picture('https://qrco.de/bcXYZ1')).buffer.toString('base64')}`
  const other = await page.context().newPage()
  await other.setViewportSize({ width: 2400, height: 3000 })
  await other.setContent(`<body style="margin:0;background:linear-gradient(120deg,#777,#b5a98f)"><img src="${code}" style="position:absolute;left:700px;top:1100px;width:900px;transform:rotate(17deg);filter:brightness(.8) blur(1.5px)">`)
  const buffer = await other.screenshot({ type: 'jpeg', quality: 70 })
  await other.close()
  await page.goto('/will-this-qr-code-die')
  await page.getByLabel('Choose a picture').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer })
  await expect(page.locator('#verdict-title')).toHaveText('Yes, this code can die.')
})

test('prints codes at the chosen size, one full A4 page at a time', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { document.title = 'printed' } })
  await fixedCode(page, 'https://shop.com/print')
  const pages = async () => ((await page.pdf({ format: 'A4', preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length
  for (const [size, fits] of [['2', 77], ['3', 40], ['5', 15], ['8', 6], ['12', 2]] as const) {
    await page.getByRole('button', { name: 'Print', exact: true }).click()
    await page.getByLabel('Size of each code').selectOption(size)
    await expect(page.getByText(`${fits} fit on one A4 page.`)).toBeVisible()
    await page.getByRole('button', { name: 'Open print window' }).click()
    await expect(page.locator('#sheet img')).toHaveCount(fits)
    await expect(page.locator('#print')).toBeHidden()
    expect(await pages(), `${size} cm`).toBe(1)
  }
  await page.emulateMedia({ media: 'print' })
  const image = page.locator('#sheet img').first()
  expect((await image.boundingBox())!.width).toBeCloseTo((12 / 2.54) * 96, 0)
  const png = PNG.sync.read(await image.screenshot())
  expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe('https://shop.com/print')
  await expect(page.locator('.tool')).toBeHidden()

  await page.emulateMedia({ media: null })
  await expect(page.locator('#sheet')).toBeHidden()
  await page.mouse.click(5, 300)
  await expect(page.locator('#sheet')).toHaveCount(0)
  await page.getByRole('button', { name: 'Print', exact: true }).click()
  await page.getByLabel('Copies').fill('16')
  await page.getByLabel('Size of each code').press('Escape')
  await page.screenshot({ path: 'test-results/print.png' })
})
