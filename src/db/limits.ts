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

/** Gives one use back. */
export const releaseLimit = (db: D1Database, key: string) =>
  db.prepare('UPDATE limits SET count = count - 1 WHERE key = ? AND count > 0').bind(key).run()

export const clearLimit = (db: D1Database, key: string) => db.prepare('DELETE FROM limits WHERE key = ?').bind(key).run()

export const deleteExpiredLimits = (db: D1Database, time: number) =>
  db.prepare('DELETE FROM limits WHERE expires_at <= ?').bind(time).run()
