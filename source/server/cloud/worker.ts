import { cloudPolicy, glm, type CloudModel } from '../../shared/cloud'
import { privateText } from '../../shared/privacy'
import { input } from '../lib/validate'
import { initial, reveal, report, type State } from '../lib/rules'
import { converse, dialoguePreview } from '../lib/dialogue'
import { eventType, streamTurn } from '../lib/events'
import type { Preview } from '../../shared/bubbles'
import { isReady, outputHeaders, routes, ServiceError, type Bindings } from './config'
import {
  claim,
  clean,
  complete,
  consume,
  cooldowns,
  digest,
  release,
  readReceipt,
  remaining,
  seal,
  unseal,
} from './storage'
import { completeChat, type CallInfo } from './completion'

const sites = 'https://heartline-chat-tw-play.kting0722.chatgpt.site'
const pages = 'https://holeinlove.github.io'
const base = pages + '/final_project/'
const validOrigins = new Set([sites, pages])
const assets = new Set([
  '/',
  '/index.html',
  '/heart.svg',
  '/engine/heartline-v21.js',
  '/engine/mlc-v0289.js',
  '/engine/traditional.js',
  '/engine/mlc-LICENSE.txt',
  '/engine/opencc-LICENSE.txt',
  '/engine/opencc-third-party.md',
])
const hobbies = new Set('電玩 電影 旅行 攝影 美食 咖啡 閱讀 聽音樂 看展 散步 看海 漫畫'.split(' '))
type Ctx = { waitUntil(p: Promise<unknown>): void }
type GameState = State & { glmOnly?: boolean }
type CFRequest = Request & { cf?: { country?: string } }
function json(value: unknown, origin: string, status = 200, retry = 0, trace = '') {
  const headers = new Headers(outputHeaders)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  headers.set('Vary', 'Origin')
  if (validOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Expose-Headers', 'Retry-After, X-Heartline-Model')
  }
  if (retry > 0) headers.set('Retry-After', String(retry))
  if (trace) headers.set('X-Heartline-Model', trace)
  return new Response(JSON.stringify(value), { status, headers })
}
async function read(req: Request) {
  const max = 132000
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type') || '') || !req.body)
    throw new ServiceError(415, '請從遊戲頁面送出訊息。')
  if (Number(req.headers.get('Content-Length') || 0) > max) throw new ServiceError(413, '這則請求太長了。')
  const reader = req.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0,
    body = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if ((bytes += value.length) > max) {
        await reader.cancel()
        throw new ServiceError(413, '這則請求太長了。')
      }
      body += decoder.decode(value, { stream: true })
    }
    const data = JSON.parse(body + decoder.decode())
    if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('invalid')
    return data
  } catch (e) {
    if (e instanceof ServiceError) throw e
    throw new ServiceError(400, '請求格式錯誤。')
  }
}
async function staticGame(req: Request, env: Bindings, path: string) {
  if (!assets.has(path) || !['GET', 'HEAD'].includes(req.method))
    return new Response('Not found', { status: 404 })
  if (env.ASSETS?.fetch) {
    const response = await env.ASSETS.fetch(req)
    if (response.ok || response.status === 304) return response
  }
  // Compatibility for environments without an ASSETS binding. This allowlist
  // is literal. Visitor headers, URL query and body are never forwarded.
  const file = path === '/' ? 'index.html' : path.slice(1)
  const r = await fetch(base + file, { method: req.method, redirect: 'manual' })
  if (!r.ok) return new Response('請從 GitHub Pages 遊玩。', { status: 503 })
  return new Response(r.body, {
    status: r.status,
    headers: {
      'Content-Type': file.endsWith('.js')
        ? 'text/javascript; charset=utf-8'
        : file.endsWith('.html')
          ? 'text/html; charset=utf-8'
          : r.headers.get('content-type') || 'text/plain',
      'Cache-Control': 'public, max-age=60',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
async function api(req: CFRequest, env: Bindings, ctx: Ctx, transport: typeof fetch): Promise<Response> {
  const url = new URL(req.url),
    path = url.pathname
  if (!path.startsWith('/heartline/')) return staticGame(req, env, path)
  const origin = req.headers.get('Origin') || ''
  const audit: CallInfo[] = []
  // A non-sensitive one-line category per attempt, safe for diagnostics.
  // Never log player input, IP, model output, tokens, exceptions or keys.
  try {
    if ((origin && !validOrigins.has(origin)) || (!origin && req.method !== 'GET'))
      throw new ServiceError(403, '請由正式遊戲網址開啟。')
    if (req.method === 'OPTIONS')
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          Vary: 'Origin',
          'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-Heartline-Client',
          'Access-Control-Max-Age': '7200',
        },
      })
    const country = (req.cf?.country || req.headers.get('CF-IPCountry') || '').toUpperCase()
    const available = routes(env, country)
    if (path === '/heartline/status' && req.method === 'GET') {
      if (!isReady(env)) return json({ available: false }, origin)
      const cool = await cooldowns(env.DB)
      const usable = available.filter((m) => remaining(cool, m) === 0)
      const model = usable[0] || available[0]
      return json(
        { available: !!model, model, models: available, usable, ready: usable.length > 0, version: 3 },
        origin,
      )
    }
    if (path !== '/heartline/game' || req.method !== 'POST') throw new ServiceError(404, '找不到這項服務。')
    if (!isReady(env)) throw new ServiceError(503, '雲端聊天尚未開放。')
    const tab = req.headers.get('X-Heartline-Client') || ''
    if (!/^[a-f0-9]{32}$/.test(tab)) throw new ServiceError(400, '請重新整理遊戲網頁。')
    const client = await digest('browser/' + tab)
    const db = env.DB
    const raw = await read(req)
    let glmOnly = false
    if (raw.op === 'start') {
      if (raw.consent !== cloudPolicy || !['auto', 'glm'].includes(raw.route))
        throw new ServiceError(400, '請確認年齡與雲端對話資料的使用方式。')
      glmOnly = raw.route === 'glm'
      delete raw.consent
      delete raw.route
    }
    // A player can check a lost reply or take back an uncommitted line.
    // Reuse the exact turn validation, tab binding and request fingerprint.
    const checkOnly = raw.op === 'recover'
    if (checkOnly) raw.op = 'turn'
    const data = input.safeParse(raw)
    if (!data.success) throw new ServiceError(400, '請檢查欄位，訊息限 1 到 300 字。')
    const b = data.data
    if (b.op !== 'end') {
      // Pseudonymous, daily rotating network bucket. A campus NAT shares a
      // larger allowance. IP addresses are never persisted.
      const addr = req.headers.get('CF-Connecting-IP')
      if (addr) {
        const net = await digest(env.SESSION_SECRET + '/' + Math.floor(Date.now() / 86400000) + '/' + addr)
        await consume(db, 'net:' + net, 60, 90)
      }
      await consume(db, 'tab:' + client, 60, 20)
    }
    if (b.op === 'start') {
      if (b.mode !== 'live' || !available.length || (glmOnly && !available.includes(glm)))
        throw new ServiceError(503, '目前無可用的雲端模型。')
      await consume(db, 'starts', 60, 60)
      await consume(db, 'new:' + client, 600, 18)
      ctx.waitUntil(clean(db).catch(() => undefined))
      const player = {
        ...b.player,
        nickname: '玩家',
        job: '',
        style: '',
        prefer: '皆可' as const,
        hobbies: b.player.hobbies.filter((h) => hobbies.has(h)),
      }
      const s: GameState = {
        ...initial(
          b.n,
          player,
          'live',
          b.options,
          crypto.randomUUID(),
          crypto.getRandomValues(new Uint32Array(1))[0],
        ),
        glmOnly,
      }
      return json(reveal(s, await seal(env, s, client)), origin)
    }
    const { s, until } = await unseal(env, b.token, client)
    if (b.op === 'end') return json(report(s, b.elapsed), origin)
    if (s.finish || b.turn !== s.logs.length + 1 || b.elapsed >= s.remaining)
      throw new ServiceError(409, '回合不符或時間已到，請結算。')
    if (privateText(b.text)) throw new ServiceError(422, '這段訊息可能包含個資，沒有傳給模型。')
    const order: CloudModel[] = (s as GameState).glmOnly ? available.filter((m) => m === glm) : available
    const slot = s.sid + '/' + b.turn
    const hash = await digest(
      env.SESSION_SECRET + '/' + slot + '/' + JSON.stringify([b.id, b.elapsed, b.text]),
    )
    if (!checkOnly && !order.length) throw new ServiceError(503, '這個地區或服務目前無法提供雲端聊天。')
    const cached = checkOnly ? await readReceipt(db, slot, hash) : await claim(db, slot, hash)
    if (cached) {
      const past = (await unseal(env, cached, client)).s
      return json(reveal(past, cached), origin, 200, 0, past.logs.at(-1)?.modelId || '')
    }
    if (checkOnly) return json({ uncommitted: true }, origin)
    const run = async (emit?: Preview) => {
      try {
        await consume(db, 'plays:' + client, 600, 60)
        const preview = dialoguePreview(s, b.text, emit)
        const next = await converse(
          s,
          b.text,
          b.elapsed,
          (messages) => completeChat(env, order, messages, audit, transport, preview),
          false,
        )
        const last = next.logs.at(-1)!
        const served = audit.find((a) => a.result === 'ok')?.model
        if (served) last.modelId = served
        const encoded = await seal(env, next, client, until)
        await complete(db, slot, hash, encoded, until)
        return reveal(next, encoded)
      } catch (e) {
        await release(db, slot, hash).catch(() => undefined)
        throw e
      } finally {
        if (audit.length)
          console.info('heartline inference', audit.map((a) => a.model + ' ' + a.result).join(', '))
      }
    }
    if (req.headers.get('Accept')?.includes('text/event-stream')) {
      const headers = new Headers(json(null, origin).headers)
      headers.set('Content-Type', eventType)
      headers.set('Cache-Control', 'private, no-store, no-transform')
      const body = streamTurn(
        async (preview) => {
          try {
            return { data: await run(preview) }
          } catch (e) {
            const error = serviceFailure(e, path)
            return { status: error.status, data: { error: error.message, retry: error.retry } }
          }
        },
        (job) => ctx.waitUntil(job),
      )
      return new Response(body, { headers })
    }
    const result = await run()
    return json(result, origin, 200, 0, result.reply?.modelId || '')
  } catch (e) {
    const error = serviceFailure(e, path)
    return json({ error: error.message, retry: error.retry }, origin, error.status, error.retry)
  }
}
function serviceFailure(e: unknown, path: string) {
  const error =
    e instanceof ServiceError
      ? e
      : e instanceof Error && e.message === 'duplicate'
        ? new ServiceError(502, 'AI 重複了先前的話，可以重新生成。')
        : new ServiceError(503, '服務暫時無法回覆，這一回合沒有計分。', 3)
  if (!(e instanceof ServiceError))
    console.warn(
      'heartline',
      path === '/heartline/status' ? 'status' : 'game',
      e instanceof Error && e.message === 'duplicate' ? 'repeat' : 'internal',
    )
  return error
}
export function createWorker(transport: typeof fetch = (url, init) => globalThis.fetch(url, init)) {
  return { fetch: (req: CFRequest, env: Bindings, ctx: Ctx) => api(req, env, ctx, transport) }
}
export default createWorker()
