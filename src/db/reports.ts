import { now } from '../lib/time'

export async function addReport(db: D1Database, codeId: string, reason: string): Promise<void> {
  await db.prepare('INSERT INTO reports (code_id, reason, created_at) VALUES (?, ?, ?)').bind(codeId, reason, now()).run()
}

export async function newReports(db: D1Database): Promise<{ count: number; lastId: number }> {
  const row = await db
    .prepare('SELECT COUNT(*) AS count, COALESCE(MAX(id), 0) AS lastId FROM reports WHERE alerted = 0')
    .first<{ count: number; lastId: number }>()
  return row!
}

export const markAlerted = (db: D1Database, lastId: number) =>
  db.prepare('UPDATE reports SET alerted = 1 WHERE alerted = 0 AND id <= ?').bind(lastId).run()

export const deleteOldReports = (db: D1Database, before: string) =>
  db.prepare('DELETE FROM reports WHERE created_at < ?').bind(before).run()
