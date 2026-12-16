import {
  game,
  pose,
  type Mode,
  type Options,
  type Change,
  type Mood,
  type Player,
  type End,
  type Report,
  type PublicState,
} from '../../shared/data'
export const values = {
  NEUTRAL: 0,
  TOPIC_START: 3,
  TOPIC_EXTEND: 4,
  SELF_SHARE: 3,
  HUMOR: 3,
  INTEREST_MATCH: 3,
  EMPATHY: 5,
  SPECIFIC_APPRECIATION: 3,
  MEMORY: 4,
  DEPTH: 5,
  BOUNDARY_RESPECT: 5,
  MUTUAL_SUPPORT: 5,
  FLIRT_TIMING: 4,
  INVITE_TIMING: 5,
  REPAIR: 4,
  LOW_EFFORT: -2,
  INTERROGATION: -3,
  PREMATURE_FLIRT: -3,
  SUPERFICIAL_REPEAT: -3,
  DISMISS_EMOTION: -4,
  LECTURE: -5,
  PRESSURE: -6,
  INSULT: -8,
  BOUNDARY_VIOLATION: -8,
} as const
export type Tag = keyof typeof values
export const tags: Record<Tag, string> = {
  NEUTRAL: '簡短回應',
  TOPIC_START: '開啟話題',
  TOPIC_EXTEND: '延伸話題',
  SELF_SHARE: '分享生活',
  HUMOR: '自然幽默',
  INTEREST_MATCH: '交流興趣',
  EMPATHY: '接住情緒',
  SPECIFIC_APPRECIATION: '具體欣賞',
  MEMORY: '記得細節',
  DEPTH: '交流觀點',
  BOUNDARY_RESPECT: '尊重界線',
  MUTUAL_SUPPORT: '互相支持',
  FLIRT_TIMING: '自然表達好感',
  INVITE_TIMING: '合宜邀約',
  REPAIR: '修復對話',
  LOW_EFFORT: '反覆敷衍',
  INTERROGATION: '連續追問',
  PREMATURE_FLIRT: '進展過快',
  SUPERFICIAL_REPEAT: '重複稱讚外貌',
  DISMISS_EMOTION: '否定感受',
  LECTURE: '過度說教',
  PRESSURE: '施加壓力',
  INSULT: '言語冒犯',
  BOUNDARY_VIOLATION: '忽略明確界線',
}
export type Output = {
  responseSource?: Change['responseSource']
  messages: string[]
  alternate?: string
  emotion: Mood
  gesture: string | null
  intensity: number
  primary: Tag
  secondary: Tag | null
  reason: string
  evidence: string
  alt: string | null
  dims: (number | null)[]
  stop: boolean
  eligible: boolean
  repetitive: boolean
}
export type State = {
  sid: string
  n: number
  player: Player
  mode: Mode
  options: Options
  opening: string[]
  logs: Change[]
  score: number
  remaining: number
  event: boolean
  events: number
  cool: number
  finish: End
  seed: number
  story: string
}
export const priority = [
  ['INTEREST_MATCH', 'EMPATHY', 'TOPIC_EXTEND'],
  ['DEPTH', 'MEMORY'],
  ['DEPTH', 'BOUNDARY_RESPECT', 'SPECIFIC_APPRECIATION'],
  ['BOUNDARY_RESPECT', 'MUTUAL_SUPPORT', 'SELF_SHARE'],
]
export const rates = [0.1, 0.2, 0.25, 0.08]
export function stage(score: number) {
  return score < 20 ? '疏離' : score < 40 ? '初識' : score < 60 ? '熟悉' : score < 80 ? '信任' : '通關'
}
export function rand(seed: number) {
  let v = seed | 0
  v ^= v << 13
  v ^= v >>> 17
  v ^= v << 5
  return v >>> 0 || 1
}
export function initial(
  n: number,
  player: Player,
  mode: Mode,
  options: Options,
  sid: string,
  seed: number,
): State {
  const topic = player.hobbies[0]
  const start = [
    [],
    [
      topic
        ? '欸，我看到你喜歡' + topic + '，最近有什麼新發現嗎？'
        : '嗨！我剛從一家超小的咖啡店出來。你今天過得怎麼樣？',
    ],
    ['嗨嗨，我剛逛完市集，差點又買了一束花哈哈', '換你分享一件今天的小事？'],
    player.hobbies.some((h) => /攝影|散步|看海|旅行|咖啡|閱讀/.test(h))
      ? ['嗨，看到我們的興趣有點像。', '我上週去海邊散步，風大到差點把帽子吹走哈哈。']
      : [],
  ]
  return {
    n,
    player,
    mode,
    options: { ...options, force: mode === 'demo' && options.force && !!options.seconds },
    opening: start[n],
    sid,
    seed,
    logs: [],
    score: game.start,
    remaining: game.ms,
    event: false,
    events: 0,
    cool: 0,
    finish: '',
    story: '',
  }
}
export const norm = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{Z}\p{S}\s]/gu, '')
    .replace(/(哈+|喔+|哦+|嘿+|呀+|啊+|欸+)$/u, '')
export function repeated(s: State, text: string) {
  const k = norm(text)
  return (
    !!k &&
    s.logs.some((l) => {
      const p = norm(l.text)
      if (p === k) return true
      if (Math.min(k.length, p.length) < 10) return false
      const q = [...k].filter((c, i) => p[i] === c).length
      return q / Math.max(k.length, p.length) > 0.93
    })
  )
}
export function points(n: number, o: Output, repeat: boolean, text: string) {
  let tag = o.primary
  if (o.secondary && values[o.secondary] < Math.min(0, values[tag])) tag = o.secondary
  let x: number = values[tag]
  const looks =
    /漂亮|好看|正妹|好美|很正|帥|可愛|身材/.test(text) &&
    !/風格|設計|光線|拍|穿搭|配色|品味|想法|構圖/.test(text)
  const pref = x > 0 && priority[n].includes(tag) && !(tag === 'SPECIFIC_APPRECIATION' && looks)
  const extra = !!(o.secondary && x >= 0 && o.secondary !== tag && values[o.secondary] > 0)
  x += Number(pref) + Number(extra)
  x = Math.min(8, Math.max(-8, x))
  if (repeat && x > 0) x = Math.floor(x / 2)
  return { tag, x, pref, extra }
}
export function eventPoints(s: State, elapsed: number, exit = false) {
  if (!s.event) return 0
  return elapsed >= s.options.seconds * 1000 ? (s.n === 3 ? -1 : -3) : exit ? 0 : 2
}
export const clamp = (x: number) => Math.max(0, Math.min(100, x))
export function ending(x: number, turn: number, stop: boolean, remaining: number): End {
  return x >= 80
    ? 'win'
    : x <= 0
      ? 'zero'
      : stop
        ? 'npc'
        : turn >= game.max
          ? 'limit'
          : remaining <= 0
            ? 'time'
            : ''
}
export function advance(s: State, text: string, elapsed: number, o: Output): State {
  const turn = s.logs.length + 1
  const remaining = Math.max(0, s.remaining - elapsed)
  const repetitive = repeated(s, text) || o.repetitive
  const { tag, x: raw, pref, extra } = points(s.n, o, repetitive, text)
  const original = s.logs.find((l) => norm(l.text) === norm(text))
  // A repeated opener must not earn an extra point by being reclassified as an extension.
  const x =
    original && original.content > 0 && raw > 0 ? Math.min(raw, Math.floor(original.content / 2)) : raw
  const event = eventPoints(s, elapsed)
  const score = clamp(s.score + x + event)
  const finish = ending(score, turn, o.stop, remaining)
  const delta = score - s.score
  const info = [
    pref ? '符合角色的互動偏好 +1' : '',
    extra ? '另一項正向行為 +1' : '',
    repetitive && values[tag] > 0 ? '重複內容，正向分減半取整' : '',
    delta !== x + event ? '分數已限制在 0 至 100 範圍' : '',
  ].filter(Boolean)
  const reason = o.reason + (info.length ? '（' + info.join('，') + '）' : '')
  const entry: Change = {
    ...(o.responseSource ? { responseSource: o.responseSource } : {}),
    text,
    turn,
    score,
    delta,
    event,
    content: x,
    tag: tags[tag],
    messages: o.messages,
    reason,
    alt: o.alt,
    evidence: o.evidence,
    dims: o.dims,
    emotion: o.emotion,
    gesture: pose(s.n, o.emotion, o.gesture),
    intensity: o.intensity,
    eventName: s.event ? '秒讀秒回' : s.story,
  }
  const seed = rand(s.seed)
  const chance = seed / 4294967296
  const eligible = !finish && !s.event && s.cool === 0 && s.events < 2 && s.options.seconds > 0 && o.eligible
  const next = eligible && (s.options.force || chance < rates[s.n])
  // Three full ordinary turns between two timed turns. A prompt may appear after the third.
  const newState = {
    ...s,
    logs: [...s.logs, entry],
    remaining,
    score,
    finish,
    seed,
    event: next,
    events: s.events + Number(next),
    cool: s.event ? 2 : Math.max(0, s.cool - 1),
    story: '',
  }
  return newState
}
export function report(s: State, elapsed: number): Report {
  const extra = s.finish ? 0 : eventPoints(s, Math.min(elapsed, s.remaining), true)
  const score = clamp(s.score + extra)
  return {
    logs: s.logs,
    turn: s.logs.length,
    opening: s.opening,
    score,
    extra: score - s.score,
    finish: s.finish || (score === 0 ? 'zero' : elapsed >= s.remaining ? 'time' : 'left'),
  }
}
export function reveal(s: State, token: string): PublicState {
  const last = s.logs.at(-1)
  return {
    token,
    turn: s.logs.length,
    opening: s.opening,
    score: s.score,
    event: s.event,
    finish: s.finish,
    story: s.story,
    reply: last
      ? {
          messages: last.messages,
          ...(last.responseSource ? { responseSource: last.responseSource } : {}),
          ...(last.modelId ? { modelId: last.modelId } : {}),
          emotion: last.emotion,
          intensity: last.intensity,
          gesture: last.gesture,
          delta: last.delta,
          event: last.event,
        }
      : undefined,
  }
}
