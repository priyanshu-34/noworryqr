export async function addScan(db: D1Database, id: string, day: string): Promise<void> {
  await db
    .prepare('INSERT INTO daily_scans (code_id, day, count) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET count = count + 1')
    .bind(id, day)
    .run()
}

export async function scansByDay(db: D1Database, id: string, days: number): Promise<{ day: string; count: number }[]> {
  const { results } = await db
    .prepare('SELECT day, count FROM daily_scans WHERE code_id = ? ORDER BY day DESC LIMIT ?')
    .bind(id, days)
    .all<{ day: string; count: number }>()
  return results
}

/** Scans of all codes in an account since a day, as code ID, then day, then count. */
export async function recentScans(db: D1Database, userId: string, since: string): Promise<Map<string, Map<string, number>>> {
  const { results } = await db
    .prepare(
      `SELECT s.code_id, s.day, s.count FROM codes c JOIN daily_scans s ON s.code_id = c.id
       WHERE c.user_id = ? AND s.day >= ?`,
    )
    .bind(userId, since)
    .all<{ code_id: string; day: string; count: number }>()
  const scans = new Map<string, Map<string, number>>()
  for (const { code_id, day, count } of results) scans.set(code_id, (scans.get(code_id) ?? new Map()).set(day, count))
  return scans
}

export async function countScans(db: D1Database, day: string): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(SUM(count), 0) AS n FROM daily_scans WHERE day = ?')
    .bind(day)
    .first<{ n: number }>()
  return row!.n
}
