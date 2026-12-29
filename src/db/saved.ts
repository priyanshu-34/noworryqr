import { now } from '../lib/time'
import { removeDesign } from './designs'

/** A fixed code kept in an account. "content" is encrypted. "designed" is 1 when it has its own look. */
export type SavedRow = { id: string; content: string; created_at: string; designed: number }

type NewSaved = { id: string; userId: string; content: string; contentHash: string }

/** Returns the ID of the saved code, which can be an older one with the same content. The limit is part of the INSERT, so two requests at once cannot pass it together. */
export async function addSaved(db: D1Database, code: NewSaved, max: number): Promise<string | null> {
  const { meta } = await db
    .prepare(
      `INSERT INTO saved_codes (id, user_id, content, content_hash, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM saved_codes WHERE user_id = ?2) < ?6
       ON CONFLICT DO NOTHING`,
    )
    .bind(code.id, code.userId, code.content, code.contentHash, now(), max)
    .run()
  if (meta.changes) return code.id
  return db
    .prepare('SELECT id FROM saved_codes WHERE user_id = ? AND content_hash = ?')
    .bind(code.userId, code.contentHash)
    .first<string>('id')
}

export async function listSaved(db: D1Database, userId: string): Promise<SavedRow[]> {
  const { results } = await db
    .prepare(
      `SELECT id, content, created_at, EXISTS (SELECT 1 FROM designs WHERE code_id = saved_codes.id) AS designed
       FROM saved_codes WHERE user_id = ? ORDER BY created_at DESC, id`,
    )
    .bind(userId)
    .all<SavedRow>()
  return results
}

export async function deleteSaved(db: D1Database, id: string, userId: string): Promise<boolean> {
  const [, code] = await db.batch([
    removeDesign(db, id, userId),
    db.prepare('DELETE FROM saved_codes WHERE id = ? AND user_id = ?').bind(id, userId),
  ])
  return code!.meta.changes > 0
}
