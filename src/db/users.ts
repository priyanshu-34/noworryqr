import { now } from '../lib/time'

export type User = { id: string; email: string }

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
