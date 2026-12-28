const encoder = new TextEncoder()

export const hex = (bytes: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')

export const randomHex = (bytes = 32) => hex(crypto.getRandomValues(new Uint8Array(bytes)))

export const sha256 = async (text: string) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)))

const hmacKey = (key: string) =>
  crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

export const hmac = async (key: string, text: string) =>
  hex(await crypto.subtle.sign('HMAC', await hmacKey(key), encoder.encode(text)))

export async function hmacValid(key: string, text: string, signature: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(signature)) return false
  const bytes = Uint8Array.from(signature.match(/../g)!, (h) => parseInt(h, 16))
  return crypto.subtle.verify('HMAC', await hmacKey(key), bytes, encoder.encode(text))
}

const ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/** 7 evenly random characters. Bytes of 248 and above are skipped, because 248 = 62 * 4. */
export function newId(): string {
  let id = ''
  while (id.length < 7) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < 248 && id.length < 7) id += ID_CHARS[byte % 62]
    }
  }
  return id
}
