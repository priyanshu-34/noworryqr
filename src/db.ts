import { newId } from './crypto'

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
}
export type User = { id: string; email: string }

const now = () => new Date().toISOString()

// Scans

export const getCode = (db: D1Database, id: string) =>
  db.prepare('SELECT * FROM codes WHERE id = ?').bind(id).first<Code>()

export async function addScan(db: D1Database, id: string, day: string): Promise<void> {
  await db
    .prepare('INSERT INTO daily_scans (code_id, day, count) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET count = count + 1')
    .bind(id, day)
    .run()
}

// Creating

type NewCode = { url: string; name: string; userId: string | null; claimHash: string | null }

/** The limit is part of the INSERT, so two requests at once cannot pass it together. */
export async function createCode(db: D1Database, code: NewCode, maxPerUser: number): Promise<Code | 'limit'> {
  for (let attempt = 0; ; attempt++) {
    try {
      const row = await db
        .prepare(
          `INSERT INTO codes (id, user_id, claim_hash, url, name, created_at, updated_at, checked_at)
           SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?6, ?6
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

// Users

export async function saveUser(db: D1Database, googleId: string, email: string): Promise<User> {
  const user = await db
    .prepare(
      `INSERT INTO users (id, google_id, email, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (google_id) DO UPDATE SET email = excluded.email RETURNING id, email`,
    )
    .bind(crypto.randomUUID(), googleId, email, now())
    .first<User>()
  return user!
}

export async function claimCode(db: D1Database, id: string, claimHash: string, userId: string): Promise<boolean> {
  const { meta } = await db
    .prepare('UPDATE codes SET user_id = ?, claim_hash = NULL WHERE id = ? AND claim_hash = ? AND user_id IS NULL')
    .bind(userId, id, claimHash)
    .run()
  return meta.changes > 0
}

// Managing. Every query includes the owner.

export type ListedCode = Code & { scans: number }

export async function listCodes(db: D1Database, userId: string): Promise<ListedCode[]> {
  const { results } = await db
    .prepare(
      `SELECT c.*, COALESCE((SELECT SUM(count) FROM daily_scans WHERE code_id = c.id), 0) AS scans
       FROM codes c WHERE c.user_id = ? AND c.status != 'deleted' ORDER BY c.created_at, c.id`,
    )
    .bind(userId)
    .all<ListedCode>()
  return results
}

export async function scansByDay(db: D1Database, id: string, days: number): Promise<{ day: string; count: number }[]> {
  const { results } = await db
    .prepare('SELECT day, count FROM daily_scans WHERE code_id = ? ORDER BY day DESC LIMIT ?')
    .bind(id, days)
    .all<{ day: string; count: number }>()
  return results
}

export const getOwnCode = (db: D1Database, id: string, userId: string) =>
  db
    .prepare("SELECT * FROM codes WHERE id = ? AND user_id = ? AND status != 'deleted'")
    .bind(id, userId)
    .first<Code>()

/** Only the oldest codes of a user can be edited, up to the free limit. */
export async function isEditable(db: D1Database, id: string, userId: string, max: number): Promise<boolean> {
  const { results } = await db
    .prepare("SELECT id FROM codes WHERE user_id = ? AND status != 'deleted' ORDER BY created_at, id LIMIT ?")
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

/** The row stays, so the ID is never given to anyone else. */
export async function deleteCode(db: D1Database, id: string, userId: string): Promise<boolean> {
  const { meta } = await db
    .prepare("UPDATE codes SET status = 'deleted', updated_at = ? WHERE id = ? AND user_id = ? AND status != 'deleted'")
    .bind(now(), id, userId)
    .run()
  return meta.changes > 0
}

// Limits

/** Adds one use. Returns true when the limit has been passed. */
export async function hitLimit(db: D1Database, key: string, max: number, ttlSeconds: number): Promise<boolean> {
  const time = Date.now()
  const row = await db
    .prepare(
      `INSERT INTO limits (key, count, expires_at) VALUES (?1, 1, ?2)
       ON CONFLICT DO UPDATE SET
         count = CASE WHEN expires_at <= ?3 THEN 1 ELSE count + 1 END,
         expires_at = CASE WHEN expires_at <= ?3 THEN ?2 ELSE expires_at END
       RETURNING count`,
    )
    .bind(key, time + ttlSeconds * 1000, time)
    .first<{ count: number }>()
  return row!.count > max
}

export const clearLimit = (db: D1Database, key: string) => db.prepare('DELETE FROM limits WHERE key = ?').bind(key).run()

export const deleteExpiredLimits = (db: D1Database, time: number) =>
  db.prepare('DELETE FROM limits WHERE expires_at <= ?').bind(time).run()

// Safety

export async function addReport(db: D1Database, codeId: string, reason: string): Promise<void> {
  await db.prepare('INSERT INTO reports (code_id, reason, created_at) VALUES (?, ?, ?)').bind(codeId, reason, now()).run()
}

export async function countReports(db: D1Database, from: string, to: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM reports WHERE created_at >= ? AND created_at < ?')
    .bind(from, to)
    .first<{ n: number }>()
  return row!.n
}

export async function countScans(db: D1Database, day: string): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(SUM(count), 0) AS n FROM daily_scans WHERE day = ?')
    .bind(day)
    .first<{ n: number }>()
  return row!.n
}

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

/** Blocks a code only if it still has the link that was checked. */
export async function blockCode(db: D1Database, id: string, url: string): Promise<void> {
  await db
    .prepare("UPDATE codes SET status = 'blocked', updated_at = ? WHERE id = ? AND url = ? AND status = 'active'")
    .bind(now(), id, url)
    .run()
}
