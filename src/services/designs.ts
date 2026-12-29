import { type Env, secret } from '../config/env'
import { getDesign, setDesign } from '../db/designs'
import { aesKey, decrypt, encrypt } from '../lib/crypto'
import type { Design } from '../lib/design'

// Encrypted like saved codes, because the words in a frame can be private.
const owner = (userId: string, id: string) => `${userId}:design:${id}`
const key = (env: Env) => aesKey(secret(env, 'CONTENT_KEY'))

export const saveDesign = async (env: Env, userId: string, id: string, design: Design) =>
  setDesign(env.DB, id, userId, await encrypt(await key(env), JSON.stringify(design), owner(userId, id)))

export async function readDesign(env: Env, userId: string, id: string): Promise<Design | null> {
  const content = await getDesign(env.DB, id, userId)
  return content ? JSON.parse(await decrypt(await key(env), content, owner(userId, id))) : null
}
