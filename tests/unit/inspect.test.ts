import { describe, expect, it } from 'vitest'
import { inspect } from '../../src/lib/inspect'

const kind = (text: string) => inspect(text, 's.noworryqr.test').kind

describe('inspect', () => {
  it.each([
    ['WIFI:T:WPA;S:Cafe;P:x;;', 'WiFi details'], ['BEGIN:VCARD\r\nFN:A\r\nEND:VCARD', 'a contact'], ['upi://pay?pa=a@b', 'payment details'],
    ['tel:+911234567890', 'a phone number'], ['mailto:a@b.com', 'an email address'], ['hello there', 'plain text'], ['Table 5', 'plain text'],
    ['javascript:alert(1)', 'plain text'],
  ])('%s holds its content itself', (text, what) => {
    expect(inspect(text, 's.noworryqr.test')).toEqual({ kind: 'direct', what })
  })
  it.each([
    ['https://qrco.de/bcXYZ1', 'company'], ['https://BIT.LY/abc', 'company'], ['https://www.bit.ly/abc', 'company'], ['https://sub.me-qr.com/x', 'company'],
    ['https://s.noworryqr.test/Ab3xK9p', 'ours'],
    ['https://go.shop.com/Ab3xK9p', 'short'], ['https://x.co/a1b2', 'short'],
    ['https://myshop.com/menu', 'website'], ['https://myshop.com', 'website'], ['www.myshop.com/', 'website'], ['https://myshop.com/summer-menu', 'website'],
    ['https://myshop.com/a/Ab3xK9p', 'website'], ['https://wa.me/919876543210', 'website'], ['https://maps.app.goo.gl/Ab3xK9p', 'website'],
    ['https://notbit.ly.example.com/x', 'website'],
  ])('%s is %s', (text, expected) => expect(kind(text)).toBe(expected))
})
