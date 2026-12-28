import type { C } from '../config/app'

export const clientIp = (c: C) => c.req.header('cf-connecting-ip') ?? 'unknown'

export async function readBody(c: C): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export const cleanName = (name: unknown) => (typeof name === 'string' ? name.trim().slice(0, 80) : '')
