import { cues, help } from './coach'
import { advance, rand, type State, type Output, values } from './rules'
import { demo } from './demo'
type Signals = ReturnType<typeof cues>
export function scenario(s: State, signal: Signals) {
  const dice = rand(rand(s.seed)) / 4294967296
  let cue = -1
  if (
    dice < 0.26 &&
    s.logs.length >= 2 &&
    !s.event &&
    !s.story &&
    values[signal.key] >= 0 &&
    !signal.fatigue &&
    !signal.priorNo
  ) {
    const possible = s.score >= 60 ? [1, 3, 4, 5] : s.n === 0 ? [0, 2] : [1, 2]
    cue = possible[Math.floor((dice / 0.26) * possible.length)]
  }

  return cue
}
export function simulate(s: State, text: string, elapsed: number) {
  const input = cues(s, text)
  return applyTurn(s, text, elapsed, demo(s, text), input, scenario(s, input))
}
export function applyTurn(s: State, text: string, elapsed: number, o: Output, signal: Signals, cue: number) {
  if (o.secondary && values[o.secondary] < Math.min(0, values[o.primary])) {
    o = {
      ...o,
      primary: o.secondary,
      secondary: null,
      reason: help[o.secondary][1],
      alt: help[o.secondary][2] || null,
    }
  }
  const next = advance(s, text, elapsed, o)
  if (!next.finish && !next.event && !s.story) {
    const b = o.messages.join('')
    if (o.emotion === 'sad' && /累|低落|煩|休息/.test(b) && !signal.fatigue) next.story = '心情低潮'
    else if (o.emotion === 'affection' && s.score >= 50) next.story = '曖昧時刻'
    else if (s.score >= 55 && /我想去|我好想去|一起去/.test(b)) next.story = '邀約機會'
    else if (o.messages.length === 1 && b.length <= 5 && s.logs.length >= 2 && o.emotion === 'neutral')
      next.story = '話題停頓'
    else if (cue === 1 && /照片|今天|剛剛|昨天|最近|上次/.test(b)) next.story = '生活分享'
    else if (cue === 5 && s.score >= 60 && /我覺得|其實我|我一直/.test(b)) next.story = '走心交流'
  }
  return next
}
