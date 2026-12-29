import { describe, expect, it } from 'vitest'
import { contact, scansWell, whatsapp, wifi } from '../../src/lib/payloads'

const home = { ssid: 'Cafe', password: 'espresso1', open: false, hidden: false }

describe('wifi', () => {
  it('holds the name and password', () => expect(wifi(home)).toEqual({ ok: true, text: 'WIFI:T:WPA;S:Cafe;P:espresso1;;' }))
  it('escapes special characters and keeps spaces', () =>
    expect(wifi({ ...home, ssid: 'A;B: ', password: ' p\\a,s"s;w' })).toEqual({ ok: true, text: 'WIFI:T:WPA;S:A\\;B\\: ;P: p\\\\a\\,s\\"s\\;w;;' }))
  it('leaves out the password of an open network', () =>
    expect(wifi({ ...home, open: true, hidden: true })).toEqual({ ok: true, text: 'WIFI:T:nopass;S:Cafe;H:true;;' }))
  it.each([
    [{ ssid: ' ' }, 'wifi_name'],
    [{ ssid: 'é'.repeat(17) }, 'wifi_name'],
    [{ password: 'short' }, 'wifi_password'],
    [{ password: 'x'.repeat(64) }, 'wifi_password'],
  ])('refuses %j', (change, reason) => expect(wifi({ ...home, ...change })).toMatchObject({ ok: false, reason }))
  it('accepts a 64-digit key', () => expect(wifi({ ...home, password: 'a1'.repeat(32) }).ok).toBe(true))
})

describe('contact', () => {
  const asha = { first: 'आशा', last: 'Rao; Ltd', company: 'Tea, Co', phone: '098765 43210', email: 'a@tea.in', website: 'tea.in' }
  it('makes a vCard', () =>
    expect(contact(asha)).toEqual({ ok: true, text: [
      'BEGIN:VCARD', 'VERSION:3.0', 'N:Rao\\; Ltd;आशा;;;', 'FN:आशा Rao\\; Ltd', 'ORG:Tea\\, Co',
      'TEL;TYPE=CELL:09876543210', 'EMAIL:a@tea.in', 'URL:https://tea.in/', 'END:VCARD',
    ].join('\r\n') }))
  it('leaves out empty fields', () =>
    expect(contact({ first: 'Asha', last: '', company: '', phone: '', email: '', website: '' }))
      .toEqual({ ok: true, text: 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Asha;;;\r\nFN:Asha\r\nEND:VCARD' }))
  it.each([
    [{ first: '', last: ' ' }, 'contact_name'],
    [{ phone: 'call me' }, 'phone'],
    [{ email: 'a@b' }, 'email'],
    [{ website: 'not a site' }, 'website'],
    [{ website: 'javascript:alert(1)' }, 'website'],
  ])('refuses %j', (change, reason) => expect(contact({ ...asha, ...change })).toMatchObject({ ok: false, reason }))
})

describe('whatsapp', () => {
  it.each([
    ['+91 98765-43210', '', 'https://wa.me/919876543210'],
    ['0044 (0)20 7946 0958', 'Hi & नमस्ते', 'https://wa.me/442079460958?text=Hi%20%26%20%E0%A4%A8%E0%A4%AE%E0%A4%B8%E0%A5%8D%E0%A4%A4%E0%A5%87'],
  ])('%s', (phone, message, text) => expect(whatsapp({ phone, message })).toEqual({ ok: true, text }))
  it.each(['9876543210', '+123', '+0987654321', '+91 98765 4321x', ''])('refuses %s', (phone) =>
    expect(whatsapp({ phone, message: '' })).toMatchObject({ ok: false, reason: 'whatsapp' }))
})

describe('scansWell', () => {
  it.each([
    ['#000000', '#ffffff', true],
    ['#0b3d91', '#ffe600', true],
    ['#ffffff', '#000000', false],
    ['#ffe600', '#ffffff', false],
    ['#777777', '#888888', false],
  ])('%s on %s: %s', (dark, light, good) => expect(scansWell(dark, light)).toBe(good))
})
