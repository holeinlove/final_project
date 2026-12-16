import assert from 'node:assert/strict'
import test from 'node:test'
import { initial, type State } from '../server/lib/rules'
import { conversation, converse } from '../server/lib/dialogue'
import { feedback } from '../server/lib/threads'
import { repairContext } from '../server/lib/repair'
import { simulate } from '../server/lib/scenario'
import { conversations } from './context-fixtures'

function fresh(n = 2) {
  return initial(
    n,
    { nickname: '測試暱稱', adult: true, prefer: '皆可', job: '', style: '', hobbies: [] },
    'live',
    { seconds: 0, force: false },
    'repair',
    351,
  )
}
async function live(s: State, text: string, reply: string) {
  return converse(s, text, 200, async () => ({ reply, emotion: 'neutral' }), false)
}
test('a specific answer need not contain a stock apology to survive the correction guard', async () => {
  const s = await live(fresh(1), '你那台相機是用什麼鏡頭？', '我每次出門都會帶相機。')
  const corrected = await live(s, '你剛剛沒有回答我的問題', '我街拍最常用 35mm 定焦鏡頭。')
  const row = corrected.logs.at(-1)!
  assert.equal(row.responseSource, 'AI')
  assert.equal(row.content, 0)
  assert.deepEqual(row.messages, ['我街拍最常用 35mm 定焦鏡頭。'])
  assert.equal(corrected.score, s.score)
})
test('back-to-back corrections resume the activity and the earlier story without a run of apologies', async () => {
  let s = await live(fresh(), '我剛去市集，繞了好幾圈都覺得東西太貴', '我逛街也會猶豫很久。')
  s = await live(s, '妳現在在忙什麼？', '我正在整理剛拍的照片。')
  const before = s.score
  const reminder = conversation(s, '妳剛才好像怪怪的', false)
  assert.doesNotMatch(reminder[0].content, /剛拍的照片|測試暱稱/)
  assert.match(reminder.at(-1)!.content, /剛拍的照片/)
  for (const text of ['妳剛才好像怪怪的', '你一直跳話題', '漏掉我啦', '又是這句']) {
    s = await live(s, text, '抱歉，我剛才扯遠了。')
  }
  const repairs = s.logs.slice(-4)
  const lines = repairs.map((x) => x.messages.join(''))
  assert.match(lines[0], /照片/)
  assert.match(lines[1], /市集|貴|價格/)
  assert.match(lines[2], /照片|現在|有空/)
  assert.match(lines[3], /還是/)
  assert.equal(new Set(lines).size, 4)
  assert.ok(repairs.every((row) => row.content === 0 && row.responseSource === '對話修正'))
  assert.equal(s.score, before)
})
test('a specific new question takes priority over an older one, with no cross-game carryover', async () => {
  const s = await live(fresh(1), '你最喜歡在哪裡拍照？', '我常在大稻埕拍照。')
  const text = '我是在問你相機用什麼鏡頭'
  assert.match(repairContext(s, text)?.target?.text || '', /鏡頭/)
  const next = await live(s, text, '我偏好用 35mm 的定焦鏡頭。')
  assert.equal(next.logs.at(-1)?.responseSource, 'AI')
  const other = await live(next, '我們改聊咖啡吧', '我常喝拿鐵，你喜歡哪一種？')
  assert.equal(repairContext(other, '我剛才的問題呢')?.target?.text, '我們改聊咖啡吧')
  assert.equal(repairContext(fresh(0), '你沒回答我')?.target, undefined)
})
test('a complaint about an unrelated topic cannot pull that topic into the corrected answer', async () => {
  let s = await live(fresh(), '市集那束花多少錢？', '看起來很漂亮吧。')
  s = await live(s, '為什麼突然跳到電影？', '我想跟你一起去看電影，票價很便宜。')
  assert.doesNotMatch(s.logs.at(-1)!.messages.join(''), /電影/)
  const actual = await live(s, '我是在問那束花多少錢？', '那束花是兩百五十元。')
  assert.equal(actual.logs.at(-1)?.responseSource, 'AI')
  assert.equal(actual.logs.at(-1)?.content, 0)
})
test('ordinary hobbies, pet concerns and device trouble are not complaints about the character', () => {
  for (const line of [
    '我的貓今天怪怪的',
    '我的電腦當機了',
    '你有在聽什麼歌？',
    '我最近一直跳舞',
    '我剛剛說過我喜歡旅行',
    '室友誤會我了',
  ])
    assert.equal(feedback(line), '', line)
  assert.equal(feedback('你剛才好像怪怪的'), 'distrust')
  assert.equal(feedback('妳有在聽我說話嗎？'), 'ignored')
  assert.equal(feedback('你只講自己想講的'), 'ignored')
  assert.equal(feedback('你怎麼完全不接上下文？'), 'lost')
  assert.equal(feedback('你怎麼又岔開話題了？'), 'lost')
  assert.equal(feedback('那我們改聊電影吧'), 'switch')
})
test('all four practice routes stay on the original subject after a tangent complaint', () => {
  const terms = [/遊戲|卡|關/, /拍|光|照片/, /市集|攤|逛|繞/, /夕陽|海/]
  for (const [n, lines] of conversations.entries()) {
    let s = fresh(n)
    for (const line of lines) s = simulate(s, line, 223)
    assert.match(s.logs[2].messages.join(''), terms[n])
    assert.equal(s.logs[2].content, 0)
    const all = s.logs.flatMap((x) => x.messages)
    assert.equal(all.length, new Set(all).size)
  }
})

test('a defensive retort is never treated as an answer about the NPC’s current activity', async () => {
  let s = await live(fresh(), '我也繞了好幾圈，喜歡的東西都很貴。', '我也會先看過一輪再挑。')
  s = await live(s, '妳現在在忙什麼？', '剛回完訊息，正準備喝一口冷掉的拿鐵。')
  const n = await live(s, '漏掉我啦', '對喔，你剛才問我一直跳話題，我這不是聊回來了嗎。')
  const row = n.logs.at(-1)!
  assert.equal(row.responseSource, '對話修正')
  assert.match(row.messages.join(''), /拿鐵/)
  assert.doesNotMatch(row.messages.join(''), /我這不是|跳話題/)
  const direct = await live(s, '漏掉我啦', '我正在喝那杯放到冷掉的拿鐵，現在有空聊。')
  assert.equal(direct.logs.at(-1)?.responseSource, 'AI')
})
test('listen requests and answers to recent questions are not constant invitations to interview the player', async () => {
  const start = fresh(3)
  const sharing = '我最近剛買了一本很喜歡的書。'
  assert.match(conversation(start, sharing)[0].content, /真的好奇/)
  const s = await live(start, sharing, '你是在哪家店找到的呀？')
  assert.match(conversation(s, '我昨天是在車站旁的書店買的')[0].content, /先別追問/)
  assert.match(conversation(s, '我心情不好，先別給我建議，想和你聊聊')[0].content, /別指導/)
})
