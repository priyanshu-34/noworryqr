import { now } from '../lib/time'

/** A fixed code kept in an account. "content" is encrypted. */
export type SavedRow = { id: string; content: string; created_at: string }

type NewSaved = { id: string; userId: string; content: string; contentHash: string }

/** The limit is part of the INSERT, so two requests at once cannot pass it together. */
export async function addSaved(db: D1Database, code: NewSaved, max: number): Promise<'saved' | 'full'> {
  const { meta } = await db
    .prepare(
      `INSERT INTO saved_codes (id, user_id, content, content_hash, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM saved_codes WHERE user_id = ?2) < ?6
       ON CONFLICT DO NOTHING`,
    )
    .bind(code.id, code.userId, code.content, code.contentHash, now(), max)
    .run()
  if (meta.changes) return 'saved'
  const same = await db
    .prepare('SELECT 1 FROM saved_codes WHERE user_id = ? AND content_hash = ?')
    .bind(code.userId, code.contentHash)
    .first()
  return same ? 'saved' : 'full'
}

export async function listSaved(db: D1Database, userId: string): Promise<SavedRow[]> {
  const { results } = await db
    .prepare('SELECT id, content, created_at FROM saved_codes WHERE user_id = ? ORDER BY created_at DESC, id')
    .bind(userId)
    .all<SavedRow>()
  return results
}

export async function deleteSaved(db: D1Database, id: string, userId: string): Promise<boolean> {
  const { meta } = await db.prepare('DELETE FROM saved_codes WHERE id = ? AND user_id = ?').bind(id, userId).run()
  return meta.changes > 0
}
