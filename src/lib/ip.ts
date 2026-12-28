import { type Env, secret } from '../config/env'
import { hmac } from './crypto'

/** One IPv6 customer usually has a whole /64 block, so only that part is used. */
export function ipGroup(ip: string): string {
  if (!ip.includes(':')) return ip
  const [head = '', tail] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const middle = tail === undefined ? [] : Array(Math.max(0, 8 - left.length - right.length)).fill('0')
  return [...left, ...middle, ...right].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':')
}

/** We store this keyed hash and never the address itself. */
export const ipKey = (ip: string, env: Env) => hmac(secret(env, 'IP_HASH_KEY'), ipGroup(ip))
