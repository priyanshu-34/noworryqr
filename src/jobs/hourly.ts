import { type Env, limit, secret } from '../config/env'
import { blockCode, codesToRecheck, markChecked } from '../db/codes'
import { clearLimit, deleteExpiredLimits, hitLimit } from '../db/limits'
import { countReports } from '../db/reports'
import { countScans } from '../db/scans'
import { checkLink } from '../services/web-risk'

const HOUR_MS = 3600_000

async function recheckLinks(env: Env, now: Date): Promise<void> {
  const codes = await codesToRecheck(env.DB, limit(env, 'RECHECK_BATCH'))
  const answered: string[] = []
  const unknown: string[] = []
  // Five at a time, because a Worker can have only six open connections.
  for (let i = 0; i < codes.length; i += 5) {
    await Promise.all(codes.slice(i, i + 5).map(async (code) => {
      const result = await checkLink(code.url, env)
      if (result === 'unsafe') await blockCode(env.DB, code.id, code.url)
      ;(result === 'unknown' ? unknown : answered).push(code.id)
    }))
  }
  // If Google answered for others, a link it cannot check must not hold up the queue.
  if (answered.length) await markChecked(env.DB, [...answered, ...unknown], now.toISOString())
}

async function sendAlert(env: Env, key: string, text: string): Promise<void> {
  if (await hitLimit(env.DB, key, 1, 24 * 3600)) return
  try {
    // Slack reads "text" and Discord reads "content".
    const res = await fetch(secret(env, 'ALERT_WEBHOOK'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, content: text }),
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw new Error(`Alert answered ${res.status}`)
  } catch (error) {
    await clearLimit(env.DB, key)
    throw error
  }
}

async function alertScans(env: Env, now: Date): Promise<void> {
  const day = now.toISOString().slice(0, 10)
  const scans = await countScans(env.DB, day)
  if (scans >= limit(env, 'ALERT_AT')) {
    await sendAlert(env, `alert:scans:${day}`, `${scans} scans today. Check the free plan limit.`)
  }
}

async function alertReports(env: Env, now: Date): Promise<void> {
  const to = new Date(Math.floor(now.getTime() / HOUR_MS) * HOUR_MS)
  const from = new Date(to.getTime() - HOUR_MS)
  const reports = await countReports(env.DB, from.toISOString(), to.toISOString())
  if (reports) await sendAlert(env, `alert:reports:${to.toISOString()}`, `New reports to review: ${reports}`)
}

/** Each step runs even if another one fails. */
export async function runHourly(env: Env, now: Date): Promise<void> {
  const steps = {
    recheckLinks: () => recheckLinks(env, now),
    deleteExpiredLimits: () => deleteExpiredLimits(env.DB, now.getTime()),
    alertScans: () => alertScans(env, now),
    alertReports: () => alertReports(env, now),
  }
  for (const [name, step] of Object.entries(steps)) {
    try {
      await step()
    } catch (error) {
      console.error(`Hourly step ${name} failed`, error)
    }
  }
}
