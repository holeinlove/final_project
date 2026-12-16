import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import type { State } from './rules'
const key = createHash('sha256')
  .update(process.env.SESSION_SECRET || randomBytes(32))
  .digest()
export const lifetime = 2 * 60 * 60 * 1000
export function seal(s: State, now = Date.now()) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv)
  const block = Buffer.concat([
    cipher.update(JSON.stringify({ v: 1, exp: now + lifetime, s })),
    cipher.final(),
  ])
  return Buffer.concat([iv, cipher.getAuthTag(), block]).toString('base64url')
}
export function unseal(token: string, now = Date.now()): State {
  const b = Buffer.from(token, 'base64url')
  if (b.toString('base64url') !== token) throw Error('invalid')
  const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12))
  d.setAuthTag(b.subarray(12, 28))
  const result = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString())
  if (result.v !== 1 || result.exp <= now) throw Error('expired')
  return result.s
}
export class Once<T> {
  private seen = new Map<string, { id: string; expires: number; promise: Promise<T> }>()
  perform(key: string, id: string, action: () => Promise<T>) {
    const now = Date.now()
    for (const [k, v] of this.seen) if (v.expires < now) this.seen.delete(k)
    const prev = this.seen.get(key)
    if (prev) {
      if (prev.id !== id) throw new Error('conflict')
      return prev.promise
    }
    if (this.seen.size >= 500) this.seen.delete(this.seen.keys().next().value!)
    const promise = action().catch((e) => {
      this.seen.delete(key)
      throw e
    })
    this.seen.set(key, { id, expires: now + Math.min(lifetime, 20 * 60 * 1000), promise })
    return promise
  }
}
