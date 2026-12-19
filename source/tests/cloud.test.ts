import test from 'node:test'
import { completeChat, modelReply, type CallInfo } from '../server/cloud/completion'
import { names } from '../shared/data'
import assert from 'node:assert/strict'
import { cloudFixture } from './cloud-fixture'
import { readEvents } from '../shared/stream'
import { createWorker } from '../server/cloud/worker'
import { googleBase, glmEndpoint, routes } from '../server/cloud/config'
import { googleModels, glm, cloudPolicy } from '../shared/cloud'

const origin = 'https://holeinlove.github.io'
const base = 'https://heartline-chat-tw-play.kting0722.chatgpt.site/heartline/'
const client = '0b'.repeat(16)
const start = {
  op: 'start',
  consent: cloudPolicy,
  route: 'auto',
  n: 2,
  mode: 'live',
  player: {
    nickname: '測試暱稱',
    adult: true,
    prefer: '皆可',
    hobbies: [],
    style: '測試個性',
    job: '測試職業',
  },
  options: { seconds: 0, force: false },
}
const turn = (token: string, text: string, n = 1) => ({
  op: 'turn',
  token,
  text,
  elapsed: 126,
  turn: n,
  id: 'turn-example-' + n,
})
const ok = (reply: string) =>
  Response.json({
    choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ reply, emotion: 'happy' }) } }],
  })
function fixture(respond = (id: string, count: number) => ok('第' + count + '句，真的很驚喜。')) {
  const { env, sqlite } = cloudFixture()
  const calls: { model: string; messages: { content: string; role: string }[] }[] = []
  const failures: string[] = []
  const worker = createWorker(async (url, init) => {
    const args = JSON.parse(String(init?.body))
    const z = args.model === glm
    if (String(url) !== (z ? glmEndpoint : googleBase + 'chat/completions')) failures.push('wrong host')
    if (init?.redirect !== 'manual') failures.push('redirect')
    if (new Headers(init?.headers).get('Authorization') !== 'Bearer ' + (z ? env.chat_API : env.ZAI_API_KEY))
      failures.push('wrong key')
    if (!z && args.response_format?.type !== 'json_schema') failures.push('schema')
    if (args.stream !== true || args.messages.length > 16) failures.push('stream or history')
    calls.push(args)
    return respond(args.model, calls.length)
  })
  const request = async (data?: unknown, site = origin, tab = client, opt = false) => {
    const r = await worker.fetch(
      new Request(base + (data ? 'game' : 'status'), {
        method: opt ? 'OPTIONS' : data ? 'POST' : 'GET',
        headers: {
          Origin: site,
          'X-Heartline-Client': tab,
          'Content-Type': 'application/json',
          'CF-IPCountry': 'TW',
        },
        body: data && !opt ? JSON.stringify(data) : undefined,
      }),
      env,
      { waitUntil: () => {} },
    )
    const result = opt ? {} : ((await r.json()) as Record<string, unknown>)
    assert.doesNotMatch(
      JSON.stringify(result),
      /fake-google-credential|fake-glm-credential|testing-ephemeral|chat_API|ZAI_API_KEY/,
    )
    assert.deepEqual(failures, [])
    return {
      code: r.status,
      data: result as {
        token: string
        model: string
        score: number
        turn: number
        models: string[]
        usable: string[]
        reply?: { modelId: string; messages: string[] }
        logs?: { modelId?: string }[]
      },
      r,
    }
  }
  const stream = (data: unknown) =>
    worker.fetch(
      new Request(base + 'game', {
        method: 'POST',
        headers: {
          Origin: origin,
          'X-Heartline-Client': client,
          'Content-Type': 'application/json',
          'CF-IPCountry': 'TW',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify(data),
      }),
      env,
      { waitUntil: () => {} },
    )
  return { request, env, calls, sqlite, stream }
}
test('cloud consent, CORS and signed encrypted state are required', async () => {
  const { request, calls, env } = fixture()
  assert.deepEqual((await request()).data.models, [...googleModels, glm])
  assert.deepEqual(routes(env, 'GB'), [glm])
  assert.deepEqual(routes(env, 'CH'), [glm])
  assert.equal(routes(env, 'TW')[0], googleModels[0])
  assert.equal((await request(start, 'https://other.invalid')).code, 403)
  assert.equal((await request({ ...start, consent: null })).code, 400)
  assert.equal((await request({ ...start, player: { ...start.player, adult: false } })).code, 400)
  assert.equal((await request({ ...start, route: 'arbitrary' })).code, 400)
  const preflight = await request(start, origin, client, true)
  assert.equal(preflight.code, 204)
  assert.equal(preflight.r.headers.get('Access-Control-Allow-Origin'), origin)
  const { data } = await request(start)
  assert.ok(data.token)
  assert.equal((await request(turn(data.token + 'f', '這是什麼'))).code, 410)
  assert.equal((await request(turn(data.token, '嗨'), origin, 'cd'.repeat(16))).code, 410)
  assert.equal((await request(turn(data.token, '嗨', 2))).code, 409)
  assert.equal((await request(turn(data.token, '我的電話是 0900-000-000'))).code, 422)
  assert.equal(calls.length, 0)
})
test('Google key and GLM key are isolated, same-turn receipt is idempotent and fallback keeps history', async () => {
  const { request, calls, sqlite } = fixture((_id, index) =>
    index === 2
      ? new Response(null, { status: 401 })
      : ok(index === 1 ? '聽起來你很期待呀！' : '你提過想去小琉球走走。'),
  )
  const { data } = await request(start)
  const first = turn(data.token, '我明年要去小琉球。')
  const { data: a } = await request(first)
  assert.equal(a.reply?.modelId, googleModels[0])
  assert.equal((await request(first)).data.token, a.token)
  assert.equal((await request({ ...first, text: '換一段話' })).code, 409)
  assert.equal(calls.length, 1)
  const b = await request(turn(a.token, '你記得我要去哪裡嗎？', 2))
  assert.equal(b.data.reply?.modelId, glm)
  assert.deepEqual(
    calls.map((c) => c.model),
    [googleModels[0], googleModels[0], glm],
  )
  assert.deepEqual(calls[2].messages.slice(1), calls[1].messages.slice(1))
  assert.ok(calls[2].messages[0].content.startsWith(calls[1].messages[0].content))
  assert.match(JSON.stringify(calls[2].messages), /我明年要去小琉球/)
  assert.doesNotMatch(JSON.stringify(calls), /測試暱稱|測試個性|測試職業/)
  const report = await request({ op: 'end', token: b.data.token, elapsed: 0 })
  assert.equal(report.data.logs?.length, 2)
  assert.deepEqual(
    report.data.logs?.map((l) => l.modelId),
    [googleModels[0], glm],
  )
  assert.doesNotMatch(
    JSON.stringify(sqlite.prepare('SELECT * FROM hl_receipts').all()),
    /小琉球|測試暱稱|測試個性/,
  )
})
test('quota refusal hands the same turn from Lite directly to GLM', async () => {
  const { request, calls } = fixture((id) =>
    id === glm
      ? ok('這個問題你有自己的看法嗎？')
      : new Response(null, { status: 429, headers: { 'Retry-After': '120' } }),
  )
  const { data } = await request(start)
  const t = turn(data.token, '有人在嗎？')
  const next = await request(t)
  assert.equal((await request(t)).data.token, next.data.token)
  assert.equal((await request()).data.model, glm)
  assert.equal(new Set(calls.map((x) => JSON.stringify(x.messages.slice(1)))).size, 1)
  assert.equal(next.data.reply?.modelId, glm)
  assert.deepEqual(
    calls.map((x) => x.model),
    [...googleModels, glm],
  )
  assert.equal(next.data.turn, 1)
})
test('manual GLM and blocked content never route to another host', async () => {
  const gl = fixture()
  const { data } = await gl.request({ ...start, route: 'glm' })
  const r = await gl.request(turn(data.token, '先聊旅行好嗎？'))
  assert.equal(r.data.reply?.modelId, glm)
  assert.deepEqual(
    gl.calls.map((x) => x.model),
    [glm],
  )
  const g = fixture(() => Response.json({ choices: [{ finish_reason: 'content_filter' }] }))
  const token = (await g.request(start)).data.token
  assert.equal((await g.request(turn(token, '哈囉'))).code, 422)
  assert.equal(g.calls.length, 1)
  assert.equal((await g.request({ op: 'end', token, elapsed: 0 })).data.turn, 0)
})
test('provider fails closed for disallowed configuration, invalid replies, malformed or replayed turns', async () => {
  const f = fixture(() => Response.json({ choices: [{ message: { content: 'not valid' } }] }))
  assert.deepEqual(routes({ ...f.env, GEMINI_BASE_URL: 'https://other.invalid/' }, 'TW'), [glm])
  assert.deepEqual(routes({ ...f.env, GEMINI_MODEL: 'other' }, 'TW'), [glm])
  const token = (await f.request(start)).data.token
  const failed = await f.request(turn(token, '週末你有什麼計畫？'))
  assert.equal(failed.code, 503)
  assert.equal(f.calls.length, 2)
  const report = await f.request({ op: 'end', token, elapsed: 0 })
  assert.equal(report.data.turn, 0)
  assert.equal(report.data.score, 35)
})

test('one admission per unavailable route, no repeated generation during cooldown, no lost points', async () => {
  const f = fixture((id) =>
    id === glm
      ? Response.json(
          { error: { code: '1305', message: 'internal' } },
          { status: 429, headers: { 'Retry-After': '90' } },
        )
      : new Response(null, { status: 503, headers: { 'Retry-After': '95' } }),
  )
  const token = (await f.request(start)).data.token
  const send = turn(token, '其實我剛才是想問你吃飽沒')
  const first = await f.request(send)
  assert.equal(first.code, 429)
  assert.ok(Number(first.r.headers.get('Retry-After')) >= 89)
  assert.equal(f.calls.length, 2)
  assert.deepEqual(
    f.calls.map((x) => x.model),
    ['gemini-3.5-flash-lite', 'glm-4.7-flash'],
  )
  assert.deepEqual((await f.request()).data.usable, [])
  const repeat = await f.request(send)
  assert.equal(repeat.code, 429)
  assert.equal(f.calls.length, 2)
  const report = await f.request({ op: 'end', token, elapsed: 0 })
  assert.equal(report.data.turn, 0)
  assert.equal(report.data.score, 35)
})
test('redirects are never followed and the GLM cooldown does not disable Gemini', async () => {
  const f = fixture((id) =>
    id === glm
      ? new Response(null, { status: 302, headers: { Location: 'https://example.invalid/' } })
      : ok('外面下大雨呢，先找地方躲一下吧。'),
  )
  const a = await f.request({ ...start, route: 'glm' })
  const failed = await f.request(turn(a.data.token, '外面要下雨了耶'))
  assert.equal(failed.code, 503)
  assert.deepEqual((await f.request()).data.usable, [...googleModels])
  const b = await f.request(start)
  const next = await f.request(turn(b.data.token, '現在下雨怎麼辦？'))
  assert.equal(next.data.reply?.modelId, googleModels[0])
  assert.deepEqual(
    f.calls.map((x) => x.model),
    [glm, googleModels[0]],
  )
})

test('GLM normalization still requires valid, safe, complete structured data', () => {
  const response = '{"reply"："我也會為了喜歡的書跑好多家店。"，"emotion"："' + names.happy + '",}'
  assert.equal(modelReply(response, glm).emotion, 'happy')
  assert.throws(() => modelReply(response, googleModels[0]))
  assert.throws(() => modelReply('{"reply":"www.example.invalid","emotion":"Happy"}', glm))
  assert.throws(() => modelReply('{"reply":"哈囉","emotion":"happy","extra":true}', glm))
  assert.throws(() => modelReply('{"reply":"哈囉","emotion":"unknown"}', glm))
  assert.throws(() => modelReply(null, glm))
})

function chunk(content: string, finish_reason?: string) {
  return new TextEncoder().encode(
    'data: ' + JSON.stringify({ choices: [{ delta: { content }, finish_reason }] }) + '\n\n',
  )
}
const sse = (body: ReadableStream<Uint8Array>) =>
  new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
test(
  'a first sentence is delivered before the model can finish and a receipt replays without inference',
  { timeout: 4000 },
  async () => {
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
    const writer = writable.getWriter()
    const { request, stream, calls } = fixture(() => sse(readable))
    const { data } = await request(start)
    const b = turn(data.token, '今天剛從市場回家')
    const response = await stream(b)
    assert.match(response.headers.get('Content-Type') || '', /text\/event-stream/)
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
    const frames = readEvents(response)
    await writer.write(chunk('{"reply":"你有買水果嗎？還'))
    const first = JSON.parse((await frames.next()).value!)
    assert.deepEqual(first, { type: 'preview', messages: ['你有買水果嗎？'] })
    assert.equal((await request(b)).code, 429)
    assert.equal((await request({ ...b, op: 'recover' })).code, 429)
    await writer.write(chunk('是想吃點甜的\\n我剛吃了芒果","emotion":"happy"}', 'stop'))
    const next = []
    for await (const event of frames) next.push(JSON.parse(event))
    const done = next.at(-1)
    assert.equal(done.type, 'done')
    assert.deepEqual(done.data.reply.messages, ['你有買水果嗎？', '還是想吃點甜的', '我剛吃了芒果'])
    assert.equal(done.data.turn, 1)
    assert.equal(done.data.reply.modelId, googleModels[0])
    assert.equal((await request(b)).data.token, done.data.token)
    assert.equal(calls.length, 1)
  },
)
test('failed partial generation resets the queue before fallback and exposes only the winning model', async () => {
  const { stream, request, calls } = fixture((_, i) =>
    sse(
      new ReadableStream({
        start(c) {
          c.enqueue(
            i === 1
              ? chunk('{"reply":"第一個回答暫定。')
              : chunk('{"reply":"附近哪間店最好吃？","emotion":"happy"}', 'stop'),
          )
          c.close()
        },
      }),
    ),
  )
  const { data } = await request(start)
  const events = []
  for await (const event of readEvents(await stream(turn(data.token, '我想去吃宵夜'))))
    events.push(JSON.parse(event))
  assert.deepEqual(
    events.slice(0, -1).map((v) => v.messages),
    [['第一個回答暫定。'], [], ['附近哪間店最好吃？']],
  )
  assert.equal(events.at(-1).data.reply.modelId, calls[1].model)
  assert.deepEqual(events.at(-1).data.reply.messages, ['附近哪間店最好吃？'])
  assert.equal(calls.length, 2)
})
test('provider refusals and quota events keep retry instructions and never expose a raw body', async () => {
  for (const status of [422, 429]) {
    const { stream, request, calls } = fixture(() =>
      status === 429
        ? Response.json(
            { error: { message: 'private test message' } },
            { status, headers: { 'Retry-After': '55' } },
          )
        : sse(
            new ReadableStream({
              start(c) {
                c.enqueue(chunk('private test message', 'content_filter'))
                c.close()
              },
            }),
          ),
    )
    const { data } = await request(start)
    const events = []
    for await (const event of readEvents(await stream(turn(data.token, '你今天過得如何'))))
      events.push(JSON.parse(event))
    const end = events.at(-1)
    assert.equal(end.type, 'error')
    assert.equal(end.status, status)
    assert.doesNotMatch(JSON.stringify(events), /private test message|fake-google-credential/)
    if (status === 422) assert.equal(calls.length, 1)
    else assert.ok(end.data.retry >= 54)
  }
})

test('one unavailable Lite request goes directly to GLM', async () => {
  const f = fixture((id) => (id === glm ? ok('我很喜歡聽海浪的聲音。') : new Response(null, { status: 503 })))
  const { data } = await f.request(start)
  const result = await f.request(turn(data.token, '最近喜歡去海邊散步'))
  assert.equal(result.data.reply?.modelId, glm)
  assert.deepEqual(
    f.calls.map((x) => x.model),
    ['gemini-3.5-flash-lite', 'glm-4.7-flash'],
  )
  assert.equal(result.data.turn, 1)
})

test('retired Google models remain disabled even with the previous environment and an old client', async () => {
  const f = fixture(() => new Response(null, { status: 503 }))
  Object.assign(f.env, { GEMINI_FALLBACK_MODELS: 'gemini-3.8-flash,gemini-4-hydrogen,gemini-3.6-flash' })
  const allowed = ['gemini-3.5-flash-lite', 'glm-4.7-flash']
  assert.deepEqual((await f.request()).data.models, allowed)
  const token = (await f.request(start)).data.token
  assert.equal((await f.request(turn(token, '去散步嗎？'))).code, 503)
  assert.deepEqual(
    f.calls.map((row) => row.model),
    allowed,
  )
  assert.deepEqual(routes({ ...f.env, chat_API: undefined }, 'TW'), [allowed[0]])
  assert.deepEqual(routes({ ...f.env, GEMINI_MODEL: 'gemini-4-hydrogen' }, 'TW'), [glm])
  assert.deepEqual(routes({ ...f.env, ZAI_API_KEY: undefined }, 'TW'), [glm])
})
test('a failed primary and backup do not spend a turn, and service recovery reuses the receipt', async () => {
  let online = false
  const f = fixture(() => (online ? ok('去河邊散步很舒服耶。') : new Response(null, { status: 503 })))
  const game = (await f.request(start)).data
  const msg = turn(game.token, '我去河邊走了一圈')
  assert.equal((await f.request(msg)).code, 503)
  assert.equal(f.calls.length, 2)
  online = true
  assert.equal((await f.request(msg)).code, 429)
  assert.equal(f.calls.length, 2)
  f.sqlite.exec("DELETE FROM hl_usage WHERE scope LIKE 'cool:%'")
  const done = await f.request(msg)
  assert.equal(done.data.turn, 1)
  assert.equal(done.data.reply?.modelId, 'gemini-3.5-flash-lite')
  assert.equal((await f.request(msg)).data.token, done.data.token)
  assert.equal(f.calls.length, 3)
})
test('a silent Lite call aborts before switching to the only backup and emits a startup timeout', async (t) => {
  const { env } = cloudFixture()
  const audit: CallInfo[] = []
  const starts: string[] = []
  const ready: Array<() => void> = []
  const wait = [0, 1].map(() => new Promise<void>((resolve) => ready.push(resolve)))
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() })
  const request = completeChat(
    env,
    [...googleModels, glm],
    [{ role: 'system', content: 'test' }],
    audit,
    async (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        const id = starts.length
        starts.push(JSON.parse(String(init?.body)).model)
        init?.signal?.addEventListener('abort', () => reject(Error('timeout')), { once: true })
        ready[id]()
      }),
  )
  const stopped = assert.rejects(request, { status: 504, message: /第一段/ })
  await wait[0]
  t.mock.timers.tick(9499)
  assert.deepEqual(starts, ['gemini-3.5-flash-lite'])
  t.mock.timers.tick(1)
  await wait[1]
  t.mock.timers.tick(9000)
  await stopped
  assert.deepEqual(starts, ['gemini-3.5-flash-lite', 'glm-4.7-flash'])
  assert.deepEqual(
    audit.map((x) => x.result),
    ['first-timeout', 'first-timeout'],
  )
})

test('recover is read-only for uncommitted turns, restores exact lost replies and rejects stale context', async () => {
  const { request, calls, sqlite } = fixture()
  const initial = (await request(start)).data
  const b = turn(initial.token, '今天陽光很好。')
  const recover = { ...b, op: 'recover' }
  const empty = await request(recover)
  assert.deepEqual(empty.data, { uncommitted: true })
  assert.equal(calls.length, 0)
  assert.deepEqual(sqlite.prepare('SELECT slot FROM hl_receipts').all(), [])
  const result = await request(b)
  assert.equal(result.data.turn, 1)
  const found = await request(recover)
  assert.deepEqual(found.data, result.data)
  assert.equal((await request({ ...recover, text: '不同的句子' })).code, 409)
  assert.equal((await request(recover, origin, '1a'.repeat(16))).code, 410)
  assert.equal((await request({ ...recover, elapsed: b.elapsed + 1 })).code, 409)
  assert.equal((await request({ ...recover, text: 'X'.repeat(301) })).code, 400)
  assert.equal(calls.length, 1)
})
