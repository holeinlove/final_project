import { correction, avoidEcho } from './demo'
import { boundaryReply } from './boundary'
import { cues, adjust, guard } from './coach'
import { phaseCue } from './actor'
import { type State, type Output, values } from './rules'
import { scenario, applyTurn, simulate } from './scenario'
import { generate } from './provider'
import { names } from '../../shared/data'
import { splitMessages, type Preview } from '../../shared/bubbles'
import { dialoguePreview } from './dialogue'
import { groundedMessages } from './recall'
export async function respond(
  s: State,
  text: string,
  elapsed: number,
  trace?: (r: object) => void,
  preview?: Preview,
) {
  if (s.mode === 'demo') return simulate(s, text, elapsed)
  const signal = cues(s, text)
  let o: Output
  const scene = scenario(s, signal)
  const cue = phaseCue[scene] || ''
  const fix = correction(s, text, signal)
  if (fix) return applyTurn(s, text, elapsed, { ...fix, messages: splitMessages(fix.messages) }, signal, -1)
  if (signal.injection) o = guard(s, text)
  else {
    const hint = signal.certain
      ? '僅供評估：玩家行為可能是 ' +
        signal.key +
        '，適合的反應如 ' +
        signal.m +
        '（' +
        names[signal.m] +
        '）。'
      : ''
    const ai = await generate(s, text, hint + cue, trace, undefined, dialoguePreview(s, text, preview))
    o = adjust(ai, s, text)
    if (!o.stop && values[o.primary] >= 0) {
      o.messages = groundedMessages(
        s.n,
        s.logs.map((l) => l.text),
        text,
        o.messages,
      )
    }
    if (signal.certain) o.messages = boundaryReply(s.n, signal.key, text, o.messages, o.alternate)
    if (o.stop && !/結束|不再|不想再聊|不聊|先到這|先這樣/.test(o.messages.join('')))
      o.messages = [...o.messages.slice(0, 3), '我的界線沒有被尊重，這段聊天我想先停在這裡。']
  }
  const result = avoidEcho(s, text, o)
  return applyTurn(s, text, elapsed, { ...result, messages: splitMessages(result.messages) }, signal, scene)
}
