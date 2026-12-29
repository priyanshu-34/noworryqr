import { type Env, limit, secret } from '../config/env'
import { blockCodes, type Code, codesToRecheck, markChecked } from '../db/codes'
import { clearLimit, deleteExpiredLimits, hitLimit } from '../db/limits'
import { deleteOldReports, markAlerted, newReports } from '../db/reports'
import { countScans } from '../db/scans'
import { DAY } from '../lib/time'
import { checkLink } from '../services/link-check'

const REPORT_DAYS = 90
const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY * 1000).toISOString()

async function recheckLinks(env: Env, now: Date): Promise<void> {
  const codes = await codesToRecheck(env.DB, limit(env, 'RECHECK_BATCH'))
  const unsafe: Code[] = []
  // Five at a time, because a Worker can have only six open connections.
  for (let i = 0; i < codes.length; i += 5) {
    await Promise.all(codes.slice(i, i + 5).map(async (code) => {
      if ((await checkLink(code.url, env)) === 'unsafe') unsafe.push(code)
    }))
  }
  if (unsafe.length) await blockCodes(env.DB, unsafe)
  // Links that gave no answer also go to the back of the queue. Otherwise a few of them could stop all other checks.
  if (codes.length) await markChecked(env.DB, codes.map(({ id }) => id), now.toISOString())
}

async function sendAlert(env: Env, text: string): Promise<void> {
  // Slack reads "text" and Discord reads "content".
  const res = await fetch(secret(env, 'ALERT_WEBHOOK'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, content: text }),
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) throw new Error(`Alert answered ${res.status}`)
}

async function alertScans(env: Env, day: string): Promise<void> {
  const scans = await countScans(env.DB, day)
  if (scans < limit(env, 'ALERT_AT')) return
  const key = `alert:scans:${day}`
  if (await hitLimit(env.DB, key, 1, 2 * DAY)) return
  try {
    await sendAlert(env, `${scans} scans on ${day}. Check the free plan limit.`)
  } catch (error) {
    await clearLimit(env.DB, key)
    throw error
  }
}

async function alertReports(env: Env): Promise<void> {
  const { count, lastId } = await newReports(env.DB)
  if (!count) return
  await sendAlert(env, `New reports to review: ${count}`)
  await markAlerted(env.DB, lastId)
}

/** Each step runs even if another one fails. The slowest step is last. */
export async function runHourly(env: Env, now: Date): Promise<void> {
  const steps: Record<string, () => Promise<unknown>> = {
    deleteExpiredLimits: () => deleteExpiredLimits(env.DB, now.getTime()),
    deleteOldReports: () => deleteOldReports(env.DB, daysBefore(now, REPORT_DAYS)),
    alertReports: () => alertReports(env),
    alertScans: () => alertScans(env, now.toISOString().slice(0, 10)),
    // Scans made after the last run of a day are seen just after midnight.
    ...(now.getUTCHours() === 0 && { alertYesterday: () => alertScans(env, daysBefore(now, 1).slice(0, 10)) }),
    recheckLinks: () => recheckLinks(env, now),
  }
  for (const [name, step] of Object.entries(steps)) {
    try {
      await step()
    } catch (error) {
      console.error(`Hourly step ${name} failed`, error)
    }
  }
}
