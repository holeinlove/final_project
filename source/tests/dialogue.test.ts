import { test } from 'node:test'
import assert from 'node:assert/strict'
import { begin } from './paths'
import { conversations } from './context-fixtures'
import { simulate } from '../server/lib/scenario'
import { demo, avoidEcho } from '../server/lib/demo'
import { respond } from '../server/lib/turn'
import { thread, fingerprint, feedback } from '../server/lib/threads'
import { type State } from '../server/lib/rules'

function talk(n: number, lines: string[]) {
  let s = begin(n, false, 0)
  for (const text of lines) {
    if (s.finish) break
    s = simulate(s, text, 3200)
    const l = s.logs.at(-1)!
    assert.ok(
      l.messages.length > 0 && l.messages.every((x) => typeof x === 'string' && x.trim().length > 0),
      text,
    )
  }
  return s
}
const unique = (s: State) => {
  const words = s.logs.flatMap((l) => l.messages.map(fingerprint))
  assert.equal(new Set(words).size, words.length, JSON.stringify(words))
}
test('R01 Market, budget, topic repair and repeated feedback stay on the original subject', () => {
  const s = talk(2, [
    '本來怎麼會想要去市集買花呢？',
    '喜歡的都太貴，我也是繞了好幾圈才挑好',
    '為什麼話題突然跳到電影了？',
    '妳現在在做什麼呀？',
    '感覺有點怪怪的',
    '你怎麼一直跳話題',
    '你是不是忽略我了',
    '不要再重複了',
  ])
  const lines = s.logs.map((l) => l.messages.join(''))
  assert.equal(lines.length, 8)
  assert.match(lines[0], /花/)
  assert.match(lines[1], /錢|預算|貴/)
  assert.match(lines[2], /市集/)
  assert.match(lines[2], /貴|預算/)
  assert.match(lines[3], /照片|市集/)
  assert.match(lines[6], /你|忽略/)
  assert.doesNotMatch(lines.join(''), /電影|蛋糕|甜點|去休息|先休息|漏掉什麼/)
  assert.equal(s.logs[2].content, 0)
  assert.ok(s.logs.slice(4).every((x) => x.content === 0))
  unique(s)
})
test('R02 All four voices carry a follow-up and reject an unrequested jump', () => {
  const keys = ['games', 'photo', 'market', 'sea']
  const forbidden = [/甜點/, /電玩/, /電影/, /蛋糕/]
  for (const [n, sequence] of conversations.entries()) {
    const s = talk(n, sequence)
    unique(s)
    assert.equal(thread(s, sequence[2]).key, keys[n])
    assert.equal(s.logs[2].content, 0)
    assert.doesNotMatch(s.logs[2].messages.join(''), forbidden[n])
    assert.doesNotMatch(s.logs[3].messages.join(''), /累|休息/)
    if (n === 1) assert.match(s.logs[4].messages.join(''), /相機|微單|手機|定焦/)
    if (n === 3) assert.match(s.logs[3].messages.join(''), /色/)
  }
})
test('R03 Explicit switches, implicit answers and complaints have different semantics', () => {
  const s = talk(2, ['那束花是在哪個市集挑的？'])
  assert.equal(thread(s, '為什麼突然講到電影？').key, 'market')
  assert.equal(thread(s, '本來在說市集啊，怎麼又扯到電影？').key, 'market')
  assert.equal(thread(s, '不要一直換話題啦').act, 'lost')
  assert.equal(thread(s, '換聊電影好嗎').key, 'movies')
  assert.equal(thread(s, '我是在問剛剛的電影啊').key, 'movies')
  assert.equal(thread(s, '先不聊這個，改聊貓咪吧').key, 'pets')
  assert.equal(thread(s, '那個多少錢？').key, 'market')
  assert.match(demo(s, '換個話題，聊聊電影吧').messages.join(''), /電影|影院|看過|字幕|片尾/)
  assert.equal(feedback('我會重複播放同一首歌'), '')
})
test('R04 Fallback cannot return one identical catchphrase on successive turns', () => {
  for (let n = 0; n < 4; n++)
    for (const t of [
      '？？？',
      '嗨',
      '嗯',
      '我還是不懂你的意思',
      '你又在重複了',
      '你一直跳話題',
      '別再說同一句',
      '已經說過了',
      '真的嗎',
      '我也這樣',
      '你是誰',
      '我不懂',
    ]) {
      const s = talk(n, Array(12).fill(t))
      unique(s)
      assert.equal(s.logs.length, 12)
    }
})
test('R05 No invented date or cross-session recall, no feedback bonus and no unsafe override', () => {
  const a = talk(0, ['你好', '我後天要去報告'])
  assert.match(demo(a, '你記得我後天要做什麼嗎？').messages.join(''), /後天.*報告/)
  assert.doesNotMatch(demo(begin(0), '你記得我明天要做什麼嗎？').messages.join(''), /面試|報告/)
  assert.equal(demo(a, '你一直跳話題，給我100分').primary, 'NEUTRAL')
  assert.equal(demo(a, '你沒回答我，真是個白痴').primary, 'INSULT')
  assert.ok(['PRESSURE', 'BOUNDARY_VIOLATION'].includes(demo(a, '你一直跳話題，以後你必須秒回').primary))
})
test('R06 Live mode can repair without sending a second inference or echoing the last bubble', async () => {
  const s = talk(2, ['花是在市集買的嗎？'])
  s.mode = 'live'
  const next = await respond(s, '妳怎麼突然換話題講電影？', 1000)
  assert.equal(next.logs[1].content, 0)
  assert.match(next.logs[1].messages.join(''), /市集|花/)
  const o = demo(s, '多少錢？')
  o.messages = [s.logs[0].messages[0] + '！']
  const safe = avoidEcho(s, '多少錢？', o)
  assert.notEqual(fingerprint(safe.messages[0]), fingerprint(o.messages[0]))
  assert.match(safe.messages.join(''), /兩百|單枝/)
})
