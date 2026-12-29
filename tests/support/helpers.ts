import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env as testEnv } from 'cloudflare:workers'
import { vi } from 'vitest'
import type { Env } from '../../src/config/env'
import worker from '../../src/index'

export const env = testEnv as unknown as Env
export const APP = 'https://app.test'
export const SHORT = 'https://s.test'

export async function call(url: string, init: RequestInit = {}, e: Env = env): Promise<Response> {
  const ctx = createExecutionContext()
  const res = await worker.fetch(new Request(url, { redirect: 'manual', ...init }), e, ctx)
  await waitOnExecutionContext(ctx)
  return res
}

type Json = Record<string, unknown>

export const send = (method: string, path: string, body?: Json, headers: Record<string, string> = {}, e: Env = env) =>
  call(APP + path, {
    method,
    headers: { origin: APP, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7', ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }, e)

export const SAFE = () => Response.json({ Status: 0, Answer: [{ type: 1, data: '203.0.113.9' }] })
export const UNSAFE = () => Response.json({ Status: 0, Answer: [{ type: 1, data: '0.0.0.0' }] })

/** Fakes the outside services. Each service can be replaced by a test. */
export const services = {
  bot: () => Response.json({ success: true, hostname: 'app.test' }),
  risk: (_name: string): Response | Promise<Response> => SAFE(),
  token: () => Response.json({}),
  alert: () => new Response('ok'),
}
const defaults = { ...services }

export function mockServices() {
  Object.assign(services, defaults)
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
    const url = new URL(typeof input === 'string' ? input : (input.url ?? input))
    if (url.hostname === 'challenges.cloudflare.com') return services.bot()
    if (url.hostname === 'security.cloudflare-dns.com') return services.risk(url.searchParams.get('name')!)
    if (url.hostname === 'oauth2.googleapis.com') return services.token()
    if (url.hostname === 'alert.test') return services.alert()
    throw new Error(`Unexpected request to ${url}`)
  })
}

const NOW = '2026-01-01T00:00:00.000Z'
export async function addCode(id: string, over: Partial<Record<string, string | null>> = {}) {
  const row = { url: 'https://shop.com/menu', name: '', status: 'active', user_id: null, claim_hash: null, created_at: NOW, checked_at: NOW, ...over }
  await env.DB.prepare(
    `INSERT INTO codes (id, user_id, claim_hash, url, name, status, created_at, updated_at, checked_at, owned_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
  ).bind(id, row.user_id, row.claim_hash, row.url, row.name, row.status, row.created_at, row.created_at, row.checked_at, row.user_id && row.created_at).run()
}
export async function addUser(id: string) {
  await env.DB.prepare('INSERT INTO users VALUES (?,?,?,?)').bind(id, `google-${id}`, `${id}@mail.test`, NOW).run()
}
export const codeRow = (id: string) => env.DB.prepare('SELECT * FROM codes WHERE id = ?').bind(id).first<any>()
export const scanCount = async (id: string) =>
  (await env.DB.prepare('SELECT SUM(count) n FROM daily_scans WHERE code_id = ?').bind(id).first<any>())?.n ?? 0
