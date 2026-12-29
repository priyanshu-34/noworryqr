import { newId } from '../lib/crypto'
import { now } from '../lib/time'
import { removeDesign } from './designs'

export type Code = {
  id: string
  user_id: string | null
  claim_hash: string | null
  url: string
  name: string
  status: 'active' | 'blocked' | 'deleted'
  created_at: string
  updated_at: string
  checked_at: string
  /** When the code joined the account. */
  owned_at: string | null
}

export const getCode = (db: D1Database, id: string) =>
  db.prepare('SELECT * FROM codes WHERE id = ?').bind(id).first<Code>()

type NewCode = { url: string; name: string; userId: string | null; claimHash: string | null }

/** The limit is part of the INSERT, so two requests at once cannot pass it together. */
export async function createCode(db: D1Database, code: NewCode, maxPerUser: number): Promise<Code | 'limit'> {
  for (let attempt = 0; ; attempt++) {
    try {
      const row = await db
        .prepare(
          `INSERT INTO codes (id, user_id, claim_hash, url, name, created_at, updated_at, checked_at, owned_at)
           SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?6, ?6, CASE WHEN ?2 IS NULL THEN NULL ELSE ?6 END
           WHERE ?2 IS NULL OR (SELECT COUNT(*) FROM codes WHERE user_id = ?2 AND status != 'deleted') < ?7
           RETURNING *`,
        )
        .bind(newId(), code.userId, code.claimHash, code.url, code.name, now(), maxPerUser)
        .first<Code>()
      return row ?? 'limit'
    } catch (error) {
      // The random ID was already taken, so try another one.
      if (attempt === 4 || !String(error).includes('codes.id')) throw error
    }
  }
}

export async function claimCode(db: D1Database, id: string, claimHash: string, userId: string): Promise<boolean> {
  const { meta } = await db
    .prepare('UPDATE codes SET user_id = ?, owned_at = ?, claim_hash = NULL WHERE id = ? AND claim_hash = ? AND user_id IS NULL')
    .bind(userId, now(), id, claimHash)
    .run()
  return meta.changes > 0
}

// Every query below includes the owner.

/** "designed" is 1 when the code has its own look. */
export type ListedCode = Code & { scans: number; designed: number }

export async function listCodes(db: D1Database, userId: string): Promise<ListedCode[]> {
  const { results } = await db
    .prepare(
      `SELECT c.*, COALESCE((SELECT SUM(count) FROM daily_scans WHERE code_id = c.id), 0) AS scans,
         EXISTS (SELECT 1 FROM designs WHERE code_id = c.id) AS designed
       FROM codes c WHERE c.user_id = ? AND c.status != 'deleted' ORDER BY c.owned_at, c.id`,
    )
    .bind(userId)
    .all<ListedCode>()
  return results
}

export const getOwnCode = (db: D1Database, id: string, userId: string) =>
  db
    .prepare("SELECT * FROM codes WHERE id = ? AND user_id = ? AND status != 'deleted'")
    .bind(id, userId)
    .first<Code>()

/** Only the first codes in an account can be edited, up to the free limit. */
export async function isEditable(db: D1Database, id: string, userId: string, max: number): Promise<boolean> {
  const { results } = await db
    .prepare("SELECT id FROM codes WHERE user_id = ? AND status != 'deleted' ORDER BY owned_at, id LIMIT ?")
    .bind(userId, max)
    .all<{ id: string }>()
  return results.some((row) => row.id === id)
}

export async function updateCode(
  db: D1Database, id: string, userId: string, change: { url?: string; name?: string },
): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `UPDATE codes SET url = COALESCE(?1, url), name = COALESCE(?2, name), updated_at = ?3,
         checked_at = CASE WHEN ?1 IS NULL THEN checked_at ELSE ?3 END
       WHERE id = ?4 AND user_id = ?5 AND status != 'deleted'`,
    )
    .bind(change.url ?? null, change.name ?? null, now(), id, userId)
    .run()
  return meta.changes > 0
}

/** The empty row stays, so the ID is never given to anyone else. */
export async function deleteCode(db: D1Database, id: string, userId: string): Promise<boolean> {
  // The design goes first, while the code still has its owner.
  const [, code] = await db.batch([
    removeDesign(db, id, userId),
    db
      .prepare("UPDATE codes SET status = 'deleted', url = '', name = '', user_id = NULL, updated_at = ? WHERE id = ? AND user_id = ? AND status != 'deleted'")
      .bind(now(), id, userId),
  ])
  return code!.meta.changes > 0
}

// Safety checks

export async function codesToRecheck(db: D1Database, limit: number): Promise<Code[]> {
  const { results } = await db
    .prepare("SELECT * FROM codes WHERE status = 'active' ORDER BY checked_at LIMIT ?")
    .bind(limit)
    .all<Code>()
  return results
}

export async function markChecked(db: D1Database, ids: string[], time: string): Promise<void> {
  await db
    .prepare('UPDATE codes SET checked_at = ? WHERE id IN (SELECT value FROM json_each(?))')
    .bind(time, JSON.stringify(ids))
    .run()
}

/** Blocks each code only if it still has the link that was checked. */
export async function blockCodes(db: D1Database, codes: Code[]): Promise<void> {
  await db
    .prepare(
      `UPDATE codes SET status = 'blocked', updated_at = ?
       WHERE status = 'active' AND (id, url) IN (SELECT value ->> 0, value ->> 1 FROM json_each(?))`,
    )
    .bind(now(), JSON.stringify(codes.map(({ id, url }) => [id, url])))
    .run()
}
