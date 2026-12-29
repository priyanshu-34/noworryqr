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

const aesKey = async (key: string) =>
  crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', encoder.encode(key)), 'AES-GCM', false, ['encrypt', 'decrypt'])

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

/** "<iv>.<encrypted text>". It opens only with the same "owner". */
export async function encrypt(key: string, text: string, owner: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const algorithm = { name: 'AES-GCM', iv, additionalData: encoder.encode(owner) }
  const data = await crypto.subtle.encrypt(algorithm, await aesKey(key), encoder.encode(text))
  return `${base64(iv)}.${base64(new Uint8Array(data))}`
}

export async function decrypt(key: string, value: string, owner: string): Promise<string> {
  const [iv, data] = value.split('.').map(fromBase64)
  const algorithm = { name: 'AES-GCM', iv: iv!, additionalData: encoder.encode(owner) }
  return new TextDecoder().decode(await crypto.subtle.decrypt(algorithm, await aesKey(key), data!))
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
