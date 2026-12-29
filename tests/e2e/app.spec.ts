import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

async function readPng(page: Page): Promise<string | undefined> {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download PNG' }).click()])
  const png = PNG.sync.read(readFileSync(await download.path()))
  expect(png.width).toBe(1024)
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data
}
const create = async (page: Page, link: string) => {
  await page.getByRole('textbox', { name: 'Your link' }).fill(link)
  await page.getByRole('button', { name: 'Create QR code' }).click()
}
const watchApi = (page: Page) => {
  const calls: string[] = []
  page.on('request', (r) => { if (r.url().startsWith('http://localhost:8787/api/')) calls.push(r.method()) })
  return calls
}

/** Signs in and deletes codes left by an earlier test. */
async function signIn(page: Page) {
  await page.goto('/login?next=/codes')
  await expect(page.getByRole('heading', { name: 'My codes' })).toBeVisible()
  await page.evaluate(async () => {
    for (const item of document.querySelectorAll<HTMLElement>('.codes > li')) await fetch(item.dataset.path!, { method: 'DELETE' })
  })
  await page.reload()
}

test('first code needs no login, a second one does, and login keeps both', async ({ page, request }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Sign out' }).click()

  await page.goto('/')
  const calls = watchApi(page)
  await page.getByRole('textbox', { name: 'Your link' }).fill('shop.com/first')
  await page.getByRole('button', { name: 'Create QR code' }).dblclick()
  await expect(page.getByText('Sign in to edit this code later.')).toBeVisible({ timeout: 20_000 })
  expect(calls).toEqual(['POST'])

  const short = (await readPng(page))!
  expect(short).toMatch(/^http:\/\/s\.localhost:8787\/[A-Za-z0-9]{7}$/)
  const scan = await request.get(short, { maxRedirects: 0 })
  expect([scan.status(), scan.headers().location]).toEqual([302, 'https://shop.com/first'])

  await page.reload()
  await expect(page.locator('#holds')).toContainText(short)

  await create(page, 'shop.com/second')
  await expect(page.getByRole('heading', { name: 'Sign in to make more codes' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('link', { name: 'Continue with Google' }).click()
  await expect(page.getByRole('link', { name: 'My codes' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your link' })).toHaveValue('shop.com/second')

  await page.goto('/codes')
  await expect(page.getByText('https://shop.com/first')).toBeVisible()
})

test('fixed code holds the real link and never reaches our API', async ({ page }) => {
  await page.goto('/')
  const calls = watchApi(page)
  await page.getByText('Holds your link directly').click()
  await create(page, 'https://shop.com/menu?a=1&b=é')
  await expect(page.locator('#ready')).toBeVisible()
  expect(await readPng(page)).toBe('https://shop.com/menu?a=1&b=%C3%A9')
  expect(calls).toEqual([])
  const [svg] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download SVG' }).click()])
  expect(readFileSync(await svg.path(), 'utf8')).toContain('<svg')
})

test('bad links get a clear answer', async ({ page }) => {
  await page.goto('/')
  await create(page, 'javascript:alert(1)')
  await expect(page.getByRole('alert')).toContainText('Only web links')
  await create(page, 'unsafe.com/x')
  await expect(page.getByRole('alert')).toContainText('unsafe', { timeout: 20_000 })
  await create(page, 'https://bit.ly/abc')
  await expect(page.getByRole('alert')).toContainText('shortener')
})

test('editing changes the printed code, and names are shown as text', async ({ page, request }) => {
  await signIn(page)
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Name' }).fill('<img src=x onerror=alert(1)>')
  await create(page, 'shop.com/summer')
  await expect(page.getByText('Saved in My codes')).toBeVisible({ timeout: 20_000 })
  const short = (await readPng(page))!

  await page.goto('/codes')
  await expect(page.getByRole('heading', { name: '<img src=x onerror=alert(1)>' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Link', { exact: true }).fill('shop.com/winter')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('https://shop.com/winter')).toBeVisible()
  expect((await request.get(short, { maxRedirects: 0 })).headers().location).toBe('https://shop.com/winter')

  await page.reload()
  await page.getByText('Scans per day').click()
  await expect(page.locator('.days')).toContainText(': 1')

  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Anyone who scans this printed code will see an error. This cannot be undone.')).toBeVisible()
  await page.getByRole('button', { name: 'Delete code' }).click()
  await expect(page.getByText('You have no codes yet.')).toBeVisible()
  expect((await request.get(short, { maxRedirects: 0 })).status()).toBe(404)
})

test('explains a blocked bot check instead of waiting forever', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto('/')
  await create(page, 'shop.com/menu')
  await expect(page.getByRole('alert')).toContainText('The bot check did not load')
  await expect(page.getByRole('button', { name: 'Create QR code' })).toBeEnabled()
})

test('tells the truth when the session ended in an open tab', async ({ page, context }) => {
  await signIn(page)
  await page.goto('/')
  await context.clearCookies()
  await create(page, 'shop.com/late')
  await expect(page.getByText('Sign in to edit this code later.')).toBeVisible({ timeout: 20_000 })
})

test('forgets the last code after signing in', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('lastCode', 'http://s.localhost:8787/Ab3xK9p'))
  await signIn(page)
  expect(await page.evaluate(() => localStorage.getItem('lastCode'))).toBeNull()
})

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Your link' }).focus()
  await page.keyboard.type('shop.com/keys')
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: 'Download PNG' })).toBeVisible()
})

test('fits a 360 px wide phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const paths = ['/', '/report', '/will-this-qr-code-die', '/qr-code-stopped-working', '/do-qr-codes-expire', '/free-qr-code-plans-compared', '/about', '/privacy', '/terms', '/login?next=/codes']
  for (const path of paths) {
    await page.goto(path)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(360)
  }
})
