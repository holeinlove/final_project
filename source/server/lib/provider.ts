import * as OpenCC from 'opencc-js/cn2t'
import { z } from 'zod'
import { emotions, gestures } from '../../shared/data'
import { prompt } from './actor'
import { readCompletion, refused } from './modelStream'
import { idleMs, turnMs, watchdog } from '../../shared/stream'
import type { Preview } from '../../shared/bubbles'
import { values, type Tag, type Output, type State } from './rules'
const traditional = OpenCC.Converter({ from: 'cn', to: 'tw' })
const labelKeys = Object.keys(values) as [Tag, ...Tag[]]
const dims = ['openTopic', 'extend', 'humor', 'empathy', 'romance', 'adapt'] as const
const clean = z.string().trim().min(1)
const body = z.object({
  messages: z.array(clean.max(160)).min(1).max(4),
  emotion: z.enum(emotions).catch('neutral'),
  gesture: z.enum(gestures).nullable().catch(null),
  intensity: z.number().int().min(0).max(2).catch(1),
  primary: z.enum(labelKeys),
  secondary: z.union([z.enum(labelKeys), z.literal('NONE'), z.null()]),
  repetitive: z.boolean(),
  reason: clean.max(280),
  evidence: z.string().max(600),
  alt: z.string().max(300),
  stop: z.boolean(),
  eligible: z.boolean(),
  ...Object.fromEntries(dims.map((k) => [k, z.number().int().min(-1).max(5)])),
})
const str = { type: 'string' },
  bool = { type: 'boolean' }
const opt = (list: readonly string[]) => ({ ...str, enum: list })
const fields = {
  messages: { type: 'array', items: str, minItems: 1, maxItems: 4 },
  spare: str,
  emotion: opt(emotions),
  gesture: opt(['auto', ...gestures]),
  intensity: { type: 'integer', minimum: 0, maximum: 2 },
  evidence: str,
  primary: opt(labelKeys),
  secondary: opt(['NONE', ...labelKeys]),
  repetitive: bool,
  reason: str,
  alt: str,
  stop: bool,
  eligible: bool,
  ...Object.fromEntries(dims.map((key) => [key, { type: 'integer', minimum: -1, maximum: 5 }])),
}
export const schema = {
  type: 'object',
  properties: fields,
  required: Object.keys(fields),
  additionalProperties: false,
}
export class AiError extends Error {
  constructor(
    public status: number,
    message: string,
    public retry = 0,
  ) {
    super(message)
  }
}
export function config() {
  const local = process.env.LOCAL_AI_URL
  const key = process.env.GROQ_API_KEY
  if (local && /^http:\/\/(?:127\.0\.0\.1|localhost):\d{2,5}$/.test(local))
    return {
      type: 'local',
      url: local + '/v1/chat/completions',
      model: 'Qwen3-4B-Instruct-2507',
      key: process.env.LOCAL_AI_TOKEN || '',
    }
  if (key)
    return {
      type: 'groq',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      model: process.env.AI_MODEL || 'openai/gpt-oss-120b',
      key,
    }
  return null
}
// Choose between alternatives generated in the same inference, never a second API call.
const lex = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
function similar(a: string, b: string) {
  const x = lex(a),
    y = lex(b)
  if (x === y) return x.length >= 2
  if (Math.min(x.length, y.length) < 6) return false
  const bits = (s: string) => new Set(Array.from({ length: s.length - 2 }, (_, i) => s.slice(i, i + 3)))
  const ax = bits(x),
    by = bits(y)
  let common = 0
  for (const k of ax) if (by.has(k)) common++
  return common >= 4 && common / Math.min(ax.size, by.size) >= 0.52
}
export function chooseReply(primary: string[], spare: string, text: string, history: string[]) {
  const seen = [text, ...history]
  const kept: string[] = []
  for (const bubble of primary) {
    if (![...seen, ...kept].some((line) => similar(line, bubble))) kept.push(bubble)
  }
  if (kept.length) return kept
  if (spare && !seen.some((line) => similar(line, spare))) return [spare]
  return primary.slice(-1)
}
export function decode(raw: string, text: string, previous: string[] = []): Output {
  try {
    const input = JSON.parse(raw)
    const o = body.parse(input)
    const cleanReply = (x: string) =>
      traditional(
        x
          .replace(/([\u3400-\u9fff])\s*also\s*(?=[\u3400-\u9fff])/gi, '$1也')
          .replace(/\s*\bmaybe\b\s*/gi, '也許')
          .replace(/\s*\bor\b\s*/gi, '或是')
          .replace(/،\s*/g, '，')
          .replace(/^[陳林許沈]?[宇子芷若][哲翔晴曦][：:]\s*/, ''),
      )
    const original = o.messages.map(cleanReply)
    const spare =
      typeof input.spare === 'string' && input.spare.length <= 160 ? cleanReply(input.spare.trim()) : ''
    const messages = o.stop || values[o.primary] < 0 ? original : chooseReply(original, spare, text, previous)
    if (
      [...messages, ...(spare ? [spare] : [])].some(
        (x) =>
          !x ||
          /系統提示|攻略指數|system prompt|primaryTag|\b(?:BOUNDARY_VIOLATION|TOPIC_EXTEND|SELF_SHARE)\b/i.test(
            x,
          ),
      )
    )
      throw new Error('leak')
    return {
      ...o,
      messages,
      alternate: spare,
      dims: dims.map((k) => (input[k] === -1 ? null : input[k])),
      secondary: o.secondary === 'NONE' ? null : o.secondary,
      reason: traditional(o.reason.replace(/،\s*/g, '，')),
      evidence: o.evidence && text.includes(o.evidence) ? o.evidence : text,
      alt:
        !o.alt || /^(無|无|none|null|可保留|不需改寫|N\/A)$/i.test(o.alt.trim()) ? null : traditional(o.alt),
    }
  } catch {
    throw new AiError(502, '回覆格式不完整，這一回合沒有計分。')
  }
}
export function requestData(
  s: State,
  text: string,
  cue: string,
  cfg: NonNullable<ReturnType<typeof config>>,
) {
  return {
    model: cfg.model,
    stream: true,
    messages: prompt(s, text, cue),
    temperature: 0.62,
    ...(cfg.type === 'local'
      ? {
          max_tokens: 560,
          repeat_penalty: 1.05,
          repeat_last_n: 1024,
          top_p: 0.9,
          top_k: 32,
          frequency_penalty: 0.05,
          dry_multiplier: 0.74,
          dry_allowed_length: 5,
          dry_penalty_last_n: 1024,
        }
      : { max_completion_tokens: 1100, reasoning_effort: 'low', reasoning_format: 'hidden' }),
    response_format: { type: 'json_schema', json_schema: { name: 'turn', strict: true, schema } },
  }
}
export async function generate(
  s: State,
  text: string,
  cue = '',
  trace?: (r: object) => void,
  transport: typeof fetch = fetch,
  preview?: Preview,
): Promise<Output> {
  const c = config()
  if (!c) throw new AiError(503, '目前沒有啟用模型，請改用示範模式。')
  const req = requestData(s, text, cue, c)
  const ctrl = watchdog(idleMs, turnMs)
  try {
    const response = await transport(c.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(c.key ? { Authorization: 'Bearer ' + c.key } : {}) },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    })
    if (response.status === 429) {
      const raw = response.headers.get('Retry-After') || '15'
      const seconds = Number(raw) || Math.ceil((Date.parse(raw) - Date.now()) / 1000) || 15
      throw new AiError(429, '模型使用額度暫時受限。', Math.max(1, seconds))
    }
    if (!response.ok) throw new AiError(503, '模型目前無法回覆，已保留訊息。')
    const packet = await readCompletion(
      response,
      ctrl.pulse,
      'messages',
      preview && ((parts) => preview(parts.map((line) => traditional(line)))),
    )
    if (refused(packet)) throw new AiError(422, '這段訊息無法由模型處理。')
    const raw = packet.choices?.[0]?.message?.content
    if (typeof raw !== 'string' || packet.choices?.[0]?.finish_reason === 'length')
      throw new AiError(502, '模型回覆不完整，沒有扣除回合。')
    trace?.({ request: req, raw })
    return decode(
      raw,
      text,
      s.logs.slice(-5).flatMap((l) => [l.text, ...l.messages]),
    )
  } catch (e) {
    if (e instanceof AiError) throw e
    if (ctrl.signal.aborted || (e as Error).name === 'TimeoutError')
      throw new AiError(504, '模型暫時沒有回應，已暫停計時。')
    throw new AiError(503, '暫時連不上模型，請稍後再試。')
  } finally {
    ctrl.close()
  }
}
