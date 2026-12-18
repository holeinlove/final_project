import { readEvents } from '../../shared/stream'
import { sentences, type Preview } from '../../shared/bubbles'

type Choice = {
  index?: number
  finish_reason?: string
  delta?: { content?: unknown; refusal?: unknown }
  message?: { content?: unknown; refusal?: unknown }
}
type Packet = {
  choices?: Choice[]
  promptFeedback?: { blockReason?: string }
  error?: unknown
}
export const refused = (data: Packet) => {
  const item = data.choices?.[0]
  return !!(
    data.promptFeedback?.blockReason ||
    item?.message?.refusal ||
    item?.delta?.refusal ||
    /content_filter|safety|prohibited|recitation|sensitive/i.test(item?.finish_reason || '')
  )
}

// Decode one JSON string only as far as we have received valid characters.
// A partial backslash, Unicode escape or surrogate pair waits for the next read.
function stringPrefix(value: string) {
  const m = /^"((?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*)(")?/.exec(value)
  if (!m) return
  const text: string = JSON.parse('"' + m[1] + '"')
  return { text: text.replace(/[\ud800-\udbff]$/, ''), closed: !!m[2], end: m[0].length }
}

// Allowlist the visible field at the top level. Never stream chain of
// thought, scoring fields, fallback suggestions or raw model JSON to a player.
// Other legal key orders safely wait for the fully validated final result.
export function visiblePrefix(raw: string, field: 'reply' | 'messages') {
  const start = raw
    .replace(/^\s*<think>[\s\S]*?<\/think>/i, '')
    .replace(/^\s*\x60\x60\x60(?:json)?\s*/i, '')
    .trimStart()
  if (field === 'reply') {
    const key = /^\{\s*(?:"emotion"\s*:\s*"[a-z_]+"\s*,\s*)?"reply"\s*:\s*/i.exec(start)
    const item = key && stringPrefix(start.slice(key[0].length))
    return item ? sentences(item.text, item.closed) : []
  }
  const key = /^\{\s*"messages"\s*:\s*\[\s*/.exec(start)
  if (!key) return []
  let rest = start.slice(key[0].length)
  const result: string[] = []
  for (let i = 0; i < 4; i++) {
    const item = stringPrefix(rest)
    if (!item || item.text.length > 160) break
    result.push(...sentences(item.text, item.closed))
    if (!item.closed || !/^\s*,/.test(rest.slice(item.end))) break
    rest = rest.slice(item.end).replace(/^\s*,\s*/, '')
  }
  return result
}

export async function readCompletion(
  response: Response,
  progress: () => void,
  field: 'reply' | 'messages',
  preview?: Preview,
): Promise<Packet> {
  // Older compatible servers may ignore stream:true and return a JSON result.
  if (response.headers.get('content-type')?.includes('application/json')) return response.json()
  let raw = ''
  let last = ''
  let finished = false
  let reason = ''
  for await (const event of readEvents(response)) {
    if (!event.trim()) continue
    if (event.trim() === '[DONE]') {
      finished = true
      break
    }
    const packet: Packet = JSON.parse(event)
    if (!packet || packet.error) throw Error('provider stream error')
    if (refused(packet)) return packet
    const item = packet.choices?.[0]
    if (!item || (item.index ?? 0) !== 0) continue
    const piece = item.delta?.content ?? item.message?.content
    if (typeof piece === 'string' && piece) {
      progress()
      raw += piece
      if (raw.length > (field === 'reply' ? 1800 : 12000)) throw Error('response too large')
      if (preview && /[。！？!?.\n"]|\\n|\\u[a-fA-F0-9]{0,4}$/.test(raw.slice(-8 - piece.length))) {
        const messages = visiblePrefix(raw, field)
        const key = JSON.stringify(messages)
        if (messages.length && key !== last) {
          last = key
          preview(messages)
        }
      }
    }
    if (item.finish_reason) {
      reason = item.finish_reason
      if (!/^(stop|length)$/i.test(reason)) throw Error('incomplete generation')
      finished = true
      break
    }
  }
  if (!finished) throw Error('truncated stream')
  return { choices: [{ finish_reason: reason.toLowerCase(), message: { content: raw } }] }
}
