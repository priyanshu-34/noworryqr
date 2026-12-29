// A design belongs to an editable code or to a saved fixed code. Every query includes the owner of that code.
const OWNED = `(EXISTS (SELECT 1 FROM codes WHERE id = ?1 AND user_id = ?2 AND status != 'deleted')
  OR EXISTS (SELECT 1 FROM saved_codes WHERE id = ?1 AND user_id = ?2))`

export async function setDesign(db: D1Database, codeId: string, userId: string, content: string): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `INSERT INTO designs (code_id, content) SELECT ?1, ?3 WHERE ${OWNED}
       ON CONFLICT (code_id) DO UPDATE SET content = excluded.content`,
    )
    .bind(codeId, userId, content)
    .run()
  return meta.changes > 0
}

export const getDesign = (db: D1Database, codeId: string, userId: string) =>
  db.prepare(`SELECT content FROM designs WHERE code_id = ?1 AND ${OWNED}`).bind(codeId, userId).first<string>('content')

/** Not run yet, so that deleting a code can include it. */
export const removeDesign = (db: D1Database, codeId: string, userId: string) =>
  db.prepare(`DELETE FROM designs WHERE code_id = ?1 AND ${OWNED}`).bind(codeId, userId)
