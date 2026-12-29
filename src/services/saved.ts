import { type Env, limit, secret } from '../config/env'
import { addSaved, listSaved, type SavedRow } from '../db/saved'
import { decrypt, encrypt, hmac, randomHex } from '../lib/crypto'

export const KINDS = ['link', 'wifi', 'contact', 'whatsapp'] as const
export type Content = { kind: (typeof KINDS)[number]; title: string; text: string }
/** "content" is null when it cannot be read, for example after a key change. */
export type Saved = Pick<SavedRow, 'id' | 'created_at'> & { content: Content | null }

// Ties the content to its row, so a copied value cannot be read in another account.
const owner = (userId: string, id: string) => `${userId}:${id}`

export async function saveCode(env: Env, userId: string, content: Content): Promise<'saved' | 'full'> {
  const key = secret(env, 'CONTENT_KEY')
  const id = randomHex(8)
  return addSaved(env.DB, {
    id,
    userId,
    content: await encrypt(key, JSON.stringify(content), owner(userId, id)),
    contentHash: await hmac(key, `${content.kind}:${content.text}`),
  }, limit(env, 'MAX_SAVED'))
}

export async function savedCodes(env: Env, userId: string): Promise<Saved[]> {
  const rows = await listSaved(env.DB, userId)
  return Promise.all(rows.map(async ({ id, content, created_at }) => {
    try {
      return { id, created_at, content: JSON.parse(await decrypt(secret(env, 'CONTENT_KEY'), content, owner(userId, id))) as Content }
    } catch {
      console.error('Saved code cannot be read', id)
      return { id, created_at, content: null }
    }
  }))
}
