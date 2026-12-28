import { now } from '../lib/time'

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
