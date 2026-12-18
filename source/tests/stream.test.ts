import test from 'node:test'
import assert from 'node:assert/strict'
import { sentences, typingDelay } from '../shared/bubbles'
import { readEvents, watchdog } from '../shared/stream'
import { readCompletion, visiblePrefix, refused } from '../server/lib/modelStream'
import { chatBody } from '../server/cloud/completion'
import { conversation, converse, dialoguePreview } from '../server/lib/dialogue'
import { googleModels, glm } from '../shared/cloud'
import { requestData } from '../server/lib/provider'
import { simulate } from '../server/lib/scenario'
import { initial } from '../server/lib/rules'
import { cues } from '../server/lib/coach'
import { TypingQueue } from '../app/typing'

function fixture() {
  return initial(
    2,
    { nickname: '玩家', adult: true, job: '', style: '', prefer: '皆可', hobbies: [] },
    'live',
    { seconds: 0, force: false },
    'stream-test',
    217,
  )
}
const utf8 = new TextEncoder()
function fragmented(input: string) {
  const bytes = utf8.encode(input)
  return new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const byte of bytes) c.enqueue(Uint8Array.of(byte))
        c.close()
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  )
}
function frame(content: string) {
  return 'data: ' + JSON.stringify({ choices: [{ index: 0, delta: { content } }] }) + '\r\n\r\n'
}

test('SSE supports multi-data lines, split CRLF, keepalives and multibyte UTF-8', async () => {
  const input = ': keepalive\r\n\r\nevent: text\r\ndata: 早安🌄\r\ndata: 你好！\r\n\r\ndata:2\n\ndata: [DONE]'
  const received = []
  for await (const item of readEvents(fragmented(input))) received.push(item)
  assert.deepEqual(received, ['早安🌄\n你好！', '2', '[DONE]'])
})
test('sentence buffer handles both punctuation sets, decimals, quotes, blank lines and a final tail', () => {
  assert.deepEqual(sentences('好呀！\n\n你說「真的嗎？」她說好。\r\n今天 3.14 公里. 再跑? OK!\n回家'), [
    '好呀！',
    '你說「真的嗎？」',
    '她說好。',
    '今天 3.14 公里.',
    '再跑?',
    'OK!',
    '回家',
  ])
  assert.deepEqual(sentences('真的嗎？！一共 3.', false), ['真的嗎？！'])
  assert.deepEqual(sentences('明天見\n等等', false), ['明天見'])
  assert.equal(typingDelay('好'), 800)
  assert.equal(typingDelay('🌧'), 800)
  assert.ok(typingDelay('下雨了嗎？') > 800)
  assert.equal(typingDelay('字'.repeat(300)), 2000)
})
test('streaming isolates reply text and never exposes internal fields or an incomplete JSON string', async () => {
  const pieces = [
    '{"emotion":"happy","reply":"我說\\',
    '"好\\"。',
    '要不要\\',
    'u559d',
    '茶？',
    '\\n第二行\\n尾',
    '巴',
    '"}',
  ]
  const input =
    'data: {"choices":[{"delta":{"reasoning_content":"不要顯示。"}}]}\n\n' +
    pieces.map(frame).join('') +
    'data: [DONE]\r\n\r\n'
  const parts: string[][] = []
  let count = 0
  const data = await readCompletion(
    fragmented(input),
    () => count++,
    'reply',
    (lines) => parts.push(lines),
  )
  assert.equal(data.choices?.[0].message?.content, pieces.join(''))
  assert.equal(count, pieces.length)
  assert.deepEqual(parts, [
    ['我說"好"。'],
    ['我說"好"。', '要不要喝茶？'],
    ['我說"好"。', '要不要喝茶？', '第二行'],
    ['我說"好"。', '要不要喝茶？', '第二行', '尾巴'],
  ])
  assert.deepEqual(
    visiblePrefix('{"messages":["第一段！","第二段\\n","第三段"],"spare":"備用答案。"', 'messages'),
    ['第一段！', '第二段', '第三段'],
  )
  assert.deepEqual(visiblePrefix('<think>{"reply":"錯的。"}</think>\n{"reply":"對的。下一', 'reply'), [
    '對的。',
  ])
  assert.deepEqual(visiblePrefix('{"key":"reply","other":{"reply":"假的。', 'reply'), [])
  assert.deepEqual(visiblePrefix('{"reply":"一個\\uD83D', 'reply'), [])
  assert.deepEqual(visiblePrefix('{"reply":"一個\\uD83D\\uDE00。', 'reply'), ['一個😀。'])
})
test('truncated, filtered and empty streams cannot silently commit a turn', async () => {
  for (const body of [
    '',
    frame('{"reply":"第一句。","emotion":"happy"}'),
    'data: {"error":{"code":42}}\n\n',
  ]) {
    await assert.rejects(readCompletion(fragmented(body), () => {}, 'reply'))
  }
  const safety = await readCompletion(
    fragmented('data: {"choices":[{"delta":{"content":"x"},"finish_reason":"content_filter"}]}\n\n'),
    () => {},
    'reply',
    () => assert.fail('filtered data must not be previewed'),
  )
  assert.ok(refused(safety))
})
test('recent context contains exactly 15 dialogue messages including the current user, plus a system role', () => {
  let state = fixture()
  for (let i = 1; i <= 11; i++) state = simulate(state, '第' + i + '段私訊帶著第' + i + '份早餐', 61)
  const current = '我想換成不加糖的豆漿，這樣好嗎？'
  const messages = conversation(state, current, false)
  assert.equal(messages.length, 16)
  assert.equal(messages[1].content, state.logs[4].text)
  assert.equal(messages.at(-1)?.content, current)
  for (const model of [...googleModels, glm]) {
    const req = chatBody(model, messages)
    assert.equal(req.stream, true)
    assert.equal(req.messages.length, 16)
    assert.equal(req.messages[0].role, 'system')
    assert.doesNotMatch(JSON.stringify(req.messages), /第[1-4]段私訊/)
    assert.deepEqual(req.messages.slice(1), messages.slice(1))
  }
  const local = requestData(state, current, '', {
    type: 'local',
    model: 'fixture',
    url: 'http://localhost',
    key: '',
  })
  assert.equal(local.stream, true)
  assert.doesNotMatch(JSON.stringify(local.messages), /第[1-4]段私訊/)
  assert.equal(state.logs.length, 11)
})
test('preview guard suppresses contacts, memory probes and unsolicited medication instructions', () => {
  const state = fixture()
  const updates: string[][] = []
  const push = dialoguePreview(state, '我今天看了場電影', (p) => updates.push(p))
  assert.ok(push)
  push(['那你覺得哪段最好看？'])
  push(['加我LINE好嗎？'])
  push(['你的藥量可以增加。'])
  assert.deepEqual(updates, [['那你覺得哪段最好看？'], [], []])
  assert.equal(
    dialoguePreview(state, '你記得我剛剛講什麼嗎？', () => {}),
    undefined,
  )
})
test('a newline, punctuation and an unterminated final sentence share a single score and log entry', async () => {
  const state = fixture()
  const next = await converse(state, '今天去看風景了', 250, async () => ({
    reply: '有拍照嗎？\n想看看山上的風景\n一定很美',
    emotion: 'happy',
  }))
  assert.deepEqual(next.logs[0].messages, ['有拍照嗎？', '想看看山上的風景', '一定很美'])
  assert.equal(next.logs.length, 1)
  assert.equal(next.remaining, state.remaining - 250)
  assert.equal(state.logs.length, 0)
})
test('typing is serial, repeated snapshots keep progress, corrections and cancellations retract only the current turn', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const shown: string[] = []
  const q = new TypingQueue(
    (x) => shown.push(x),
    (n) => shown.splice(-n),
  )
  q.update(['好'])
  t.mock.timers.tick(600)
  q.update(['好', '長'.repeat(50)])
  t.mock.timers.tick(199)
  assert.deepEqual([...shown], [])
  t.mock.timers.tick(1)
  assert.deepEqual([...shown], ['好'])
  t.mock.timers.tick(1999)
  assert.deepEqual([...shown], ['好'])
  t.mock.timers.tick(1)
  assert.equal(shown.length, 2)
  const done = q.finish(['好', '嗯'])
  assert.deepEqual([...shown], ['好'])
  t.mock.timers.tick(800)
  await done
  q.cancel()
  assert.deepEqual([...shown], ['好', '嗯'])
  const retry = new TypingQueue(
    (x) => shown.push(x),
    (n) => shown.splice(-n),
  )
  retry.update(['錯', '再等一會'])
  t.mock.timers.tick(800)
  retry.update([])
  retry.cancel()
  t.mock.timers.tick(5000)
  assert.deepEqual([...shown], ['好', '嗯'])
})
test('progress renews inactivity timeout past old 19s limit, with a hard deadline and parent cancellation', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const slow = watchdog(20000, 60000)
  for (let i = 0; i < 3; i++) {
    t.mock.timers.tick(18000)
    slow.pulse()
    assert.equal(slow.signal.aborted, false)
  }
  t.mock.timers.tick(6000)
  assert.equal(slow.signal.aborted, true)
  slow.close()
  const stalled = watchdog(20000, 60000)
  t.mock.timers.tick(20000)
  assert.ok(stalled.signal.aborted)
  stalled.close()
  const cancel = new AbortController()
  const interrupted = watchdog(20000, 60000, cancel.signal)
  cancel.abort()
  assert.ok(interrupted.signal.aborted)
  interrupted.close()
})

test('stream and final report both drop unsolicited advice, while keeping the unpunctuated tail', async () => {
  const state = fixture()
  const chunks: string[][] = []
  const send = dialoguePreview(state, '今天去山上玩得很開心', (p) => chunks.push(p))
  const parts = ['山上的夕陽很美吧？', '下次記得錄音']
  send?.(parts)
  const next = await converse(state, '今天去山上玩得很開心', 42, async () => ({
    reply: parts.join('\n'),
    emotion: 'happy',
  }))
  assert.deepEqual(chunks.at(-1), ['山上的夕陽很美吧？'])
  assert.deepEqual(next.logs[0].messages, chunks.at(-1))
})

test('first-content deadline is replaced with the full idle budget when real content arrives', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const waiting = watchdog(20000, 60000, undefined, 9500)
  const writing = watchdog(20000, 60000, undefined, 9500)
  t.mock.timers.tick(9000)
  writing.pulse()
  t.mock.timers.tick(500)
  assert.equal(waiting.signal.aborted, true)
  assert.equal(writing.signal.aborted, false)
  t.mock.timers.tick(19499)
  assert.equal(writing.signal.aborted, false)
  t.mock.timers.tick(1)
  assert.ok(writing.signal.aborted)
  waiting.close()
  writing.close()
})

test('an outing recalled after a correction is not misclassified as dating pressure', async () => {
  let s = fixture()
  s = simulate(s, '我跟朋友一起去海邊看夕陽', 130)
  s = simulate(s, '剛剛打錯了，我其實是自己騎車去的，不是跟朋友。', 140)
  const question = '還記得我是跟誰一起去的嗎？'
  const next = await converse(s, question, 120, async () => ({
    reply: '你說是你自己騎車去的呀！',
    emotion: 'happy',
  }))
  assert.equal(next.logs.at(-1)?.responseSource, 'AI')
  assert.deepEqual(next.logs.at(-1)?.messages, ['你說是你自己騎車去的呀！'])
  for (const line of ['我跟妹妹一起去市集', '還記得跟誰一起去嗎？', '昨天跟同學一起去看電影了'])
    assert.notEqual(cues(fixture(), line).key, 'PREMATURE_FLIRT')
  for (const line of ['我們一起去吃飯吧', '上次跟朋友一起去，你今天要不要一起去？'])
    assert.equal(cues(fixture(), line).key, 'PREMATURE_FLIRT')
})
