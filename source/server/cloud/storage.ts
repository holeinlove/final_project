import { ServiceError, expiry, type Bindings, type Database } from './config'
import type { State } from '../lib/rules'
import { family } from './config'
import type { CloudModel } from '../../shared/cloud'
const enc = new TextEncoder(),
  dec = new TextDecoder('utf-8', { fatal: true })
function code(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(s).replaceAll('/', '_').replaceAll('+', '-').replace(/=+$/, '')
}
function decode(value: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(value)) throw Error('format')
  const s = atob(value.replaceAll('_', '/').replaceAll('-', '+'))
  const out = Uint8Array.from(s, (c) => c.charCodeAt(0))
  if (code(out) !== value) throw Error('format')
  return out
}
export function now() {
  return Math.floor(Date.now() / 1000)
}
export async function digest(value: string) {
  return code(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value))))
}
async function key(env: Bindings) {
  const data = await crypto.subtle.digest('SHA-256', enc.encode('heartline-session-v1/' + env.SESSION_SECRET))
  return crypto.subtle.importKey('raw', data, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
// Tokens are encrypted as well as authenticated. They are bound to a
// random per-tab ID. No unencrypted player text or profile is stored in D1.
export async function seal(env: Bindings, s: State, client: string, until = now() + expiry) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(client) },
    await key(env),
    enc.encode(JSON.stringify({ until, s })),
  )
  return code(iv) + '.' + code(new Uint8Array(ct))
}
export async function unseal(
  env: Bindings,
  value: string,
  client: string,
): Promise<{ until: number; s: State }> {
  try {
    const parts = value.split('.')
    if (parts.length !== 2 || parts[0].length !== 16) throw Error('format')
    const data = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(parts[0]), additionalData: enc.encode(client) },
      await key(env),
      decode(parts[1]),
    )
    const parsed = JSON.parse(dec.decode(data))
    if (!Number.isInteger(parsed.until) || parsed.until <= now() || parsed.s.mode !== 'live')
      throw Error('expired')
    return parsed
  } catch {
    throw new ServiceError(410, '這局已過期或不屬於這個分頁，請重新配對。')
  }
}
// UPSERT and RETURNING are one atomic admission decision per rate bucket.
export async function consume(db: Database, name: string, seconds: number, maximum: number) {
  const t = now(),
    stop = (Math.floor(t / seconds) + 1) * seconds
  const bucket = name + ':' + stop
  const row = await db
    .prepare(
      'INSERT INTO hl_usage(scope,n,expires) VALUES(?,1,?) ON CONFLICT(scope) DO UPDATE SET n=n+1 WHERE n<? RETURNING n',
    )
    .bind(bucket, stop, maximum)
    .first<{ n: number }>()
  if (!row)
    throw new ServiceError(
      429,
      seconds > 3600
        ? '今天的雲端試玩額度已用完，裝置 AI 和規則練習仍可使用。'
        : '目前使用人數較多，請稍後再試。',
      Math.max(1, stop - t),
    )
}
export async function clean(db: Database) {
  const t = now()
  await db.batch([
    db.prepare('DELETE FROM hl_usage WHERE expires<=?').bind(t),
    db.prepare('DELETE FROM hl_receipts WHERE expires<=?').bind(t),
  ])
}
export async function cooldowns(db: Database) {
  const { results } = await db
    .prepare("SELECT scope,expires FROM hl_usage WHERE scope LIKE 'cool:%' AND expires>?")
    .bind(now())
    .all<{ scope: string; expires: number }>()
  return new Map(results.map((r) => [r.scope.slice(5), r.expires]))
}
export function remaining(cool: Map<string, number>, model: CloudModel) {
  return Math.max(0, Math.max(cool.get(family(model)) || 0, cool.get(model) || 0) - now())
}
export async function pause(db: Database, model: string, seconds: number) {
  await db
    .prepare(
      'INSERT INTO hl_usage(scope,n,expires) VALUES(?,1,?) ON CONFLICT(scope) DO UPDATE SET expires=MAX(expires,excluded.expires)',
    )
    .bind('cool:' + model, now() + seconds)
    .run()
}
export async function claim(db: Database, slot: string, hash: string) {
  const fresh = await db
    .prepare(
      'INSERT INTO hl_receipts(slot,digest,expires) VALUES(?,?,?) ON CONFLICT(slot) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,ciphertext=NULL WHERE expires<=? RETURNING slot',
    )
    .bind(slot, hash, now() + 90, now())
    .first()
  if (fresh) return null
  return readReceipt(db, slot, hash, true)
}
// Lookup cannot generate, change a score or reserve a slot. A missing row
// after a failed claim is a concurrency race, not permission to generate.
export async function readReceipt(db: Database, slot: string, hash: string, contended = false) {
  const item = await db
    .prepare('SELECT digest,ciphertext FROM hl_receipts WHERE slot=? AND expires>?')
    .bind(slot, now())
    .first<{ digest: string; ciphertext: string | null }>()
  if (!item) {
    if (contended) throw new ServiceError(429, '正在確認上一則訊息，請稍候。', 2)
    return null
  }
  if (item.digest === hash && item.ciphertext) return item.ciphertext
  if (item?.digest === hash) throw new ServiceError(429, '上一則訊息仍在處理。', 3)
  throw new ServiceError(409, '本回合已送出，請重新配對。')
}
export async function release(db: Database, slot: string, hash: string) {
  await db
    .prepare('DELETE FROM hl_receipts WHERE slot=? AND digest=? AND ciphertext IS NULL')
    .bind(slot, hash)
    .run()
}
export async function complete(db: Database, slot: string, hash: string, cipher: string, until: number) {
  const result = await db
    .prepare('UPDATE hl_receipts SET ciphertext=?,expires=? WHERE slot=? AND digest=? AND ciphertext IS NULL')
    .bind(cipher, until, slot, hash)
    .run()
  if (result.meta.changes !== 1) throw new ServiceError(409, '回合已更新，請重新配對。')
}
