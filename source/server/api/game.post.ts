import { randomBytes, randomUUID } from 'node:crypto'
import { input } from '../lib/validate'
import { initial, report, reveal, type State } from '../lib/rules'
import { config, AiError } from '../lib/provider'
import { respond } from '../lib/turn'
import { seal, unseal, Once } from '../lib/seal'
import type { PublicState } from '../../shared/data'
import type { Preview } from '../../shared/bubbles'
import { eventType, streamTurn } from '../lib/events'

const once = new Once<PublicState>()
const rates = new Map<string, number[]>()
function check(ip: string, max: number) {
  const now = Date.now()
  const times = (rates.get(ip) || []).filter((t) => t > now - 60000)
  if (times.length >= max)
    throw new AiError(429, '送出太頻繁，請稍等一下。', Math.ceil((times[0] + 60000 - now) / 1000))
  if (rates.size > 3000) rates.delete(rates.keys().next().value!)
  rates.set(ip, [...times, now])
}
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  try {
    if (
      !getHeader(event, 'content-type')?.startsWith('application/json') ||
      getHeader(event, 'sec-fetch-site') === 'cross-site'
    )
      throw new AiError(400, '只接受遊戲內 JSON 請求。')
    const size = Number(getHeader(event, 'content-length') || 0)
    if (!size || size > 131072) throw new AiError(413, '遊戲資料長度不符。')
    const ip = getRequestIP(event) || 'unknown'
    check(ip, 180)
    const result = input.safeParse(await readBody(event))
    if (!result.success) throw new AiError(400, '請檢查暱稱、成年確認和訊息長度。')
    const b = result.data
    if (b.op === 'start') {
      if (b.mode === 'live' && !config()) throw new AiError(503, '目前未連接模型，可改用規則示範。')
      const s = initial(b.n, b.player, b.mode, b.options, randomUUID(), randomBytes(4).readUInt32BE())
      return reveal(s, seal(s))
    }
    let s: State
    try {
      s = unseal(b.token)
    } catch {
      throw new AiError(410, '這一局已過期或伺服器已重新啟動，請重新配對。')
    }
    if (b.op === 'end') return report(s, b.elapsed)
    if (s.finish || s.logs.length + 1 !== b.turn || b.elapsed >= s.remaining)
      throw new AiError(409, '回合不符或時間已到，請結算本局。')
    const run = (preview?: Preview) =>
      once.perform(s.sid + ':' + b.turn, b.id + ':' + b.text, async () => {
        if (s.mode === 'live') check('ai-' + ip, config()?.type === 'groq' ? 8 : 28)
        const next = await respond(s, b.text, b.elapsed, undefined, preview)
        return reveal(next, seal(next))
      })
    if (s.mode === 'live' && getHeader(event, 'accept')?.includes('text/event-stream')) {
      setResponseHeader(event, 'Content-Type', eventType)
      setResponseHeader(event, 'Cache-Control', 'private, no-store, no-transform')
      return sendStream(
        event,
        streamTurn(async (preview) => {
          try {
            return { data: await run(preview) }
          } catch (e) {
            const issue = failure(e)
            return { status: issue.status, data: { error: issue.message, retry: issue.retry } }
          }
        }),
      )
    }
    return await run()
  } catch (e) {
    const issue = failure(e)
    if (issue.retry) setResponseHeader(event, 'Retry-After', issue.retry)
    setResponseStatus(event, issue.status)
    return { error: issue.message, retry: issue.retry }
  }
})

function failure(e: unknown) {
  if (e instanceof AiError) return e
  return e instanceof Error && e.message === 'conflict'
    ? new AiError(409, '此回合已經送出。')
    : new AiError(400, '資料無效，請重試。')
}
