// Run after HEARTLINE_CLOUD=1 node scripts/web.mjs with:
// node --import tsx tests/stream-browser.mjs
// A loopback-only test of the real browser build and Worker. All model
// fragments and credentials below are synthetic. No Internet access needed.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdir, readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import { createWorker } from '../server/cloud/worker.ts'
import { cloudFixture } from './cloud-fixture.ts'
import { typingDelay } from '../shared/bubbles.ts'

const output = process.env.EVIDENCE_DIR || '.data/stream-browser'
await mkdir(output, { recursive: true })
const long = process.env.SLOW_STREAM === '1'
const width = Number(process.env.QA_WIDTH || 390)
const upstream = 'https://heartline-chat-tw-play.kting0722.chatgpt.site'
const { env, sqlite } = cloudFixture()
const attempts = [],
  requests = [],
  problems = [],
  jobs = []
const bubbles = ['海邊的夕陽很美耶！', '你騎了 3.5 公里嗎？', '我也想聽那段海浪聲', '聽起來很放鬆']
let fault = 'none'
let recovered = 0
let finished = false
let origin
const worker = createWorker(async (_url, init) => {
  const args = JSON.parse(init.body)
  assert.equal(args.stream, true)
  attempts.push(args.model)
  const call = attempts.length
  if (fault === 'busy') {
    await delay(200)
    return Response.json({ error: { message: 'busy' } }, { status: 429, headers: { 'Retry-After': '1' } })
  }
  if (fault === 'lost' || fault === 'fixed') {
    await delay(250)
    return Response.json({
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              reply: fault === 'lost' ? '海面上的月光一定很漂亮。' : '我也喜歡清晨安靜的天空。',
              emotion: 'happy',
            }),
          },
        },
      ],
    })
  }
  return new Response(
    new ReadableStream({
      async start(c) {
        const part = (content, finish_reason) => {
          const event =
            'data: ' + JSON.stringify({ choices: [{ delta: { content }, finish_reason }] }) + '\r\n\r\n'
          const bytes = new TextEncoder().encode(event)
          for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7))
        }
        if (call === 1) {
          part('{"reply":"海邊的夕')
          part('陽很美耶！你騎了 3.')
          await delay(150)
          part('5 公里嗎？')
          await delay(long ? 13000 : 2750)
          part('我也想聽那段海浪聲\\')
          part('n聽起來很放鬆')
          await delay(long ? 13500 : 700)
          finished = true
          part('","emotion":"happy"}', 'stop')
        } else if (call === 2) {
          part('{"reply":"我喜歡聽浪花打在石頭上的聲音。')
          await delay(1750)
          part('","emotion":"happy"}', 'stop')
        } else if (call === 3) {
          part('{"reply":"先暫時這樣回覆。')
          await delay(1550) // Unexpected EOF, no finish marker.
        } else if (call === 4) {
          part('{"reply":"晚風也很舒服呀！你比較喜歡早上嗎？","emotion":"happy"}', 'stop')
        } else throw Error('unexpected generation')
        c.close()
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  )
})
const built = await readFile('.data/static/index.html', 'utf8')
assert.ok(built.includes(upstream))
const server = createServer(async (req, res) => {
  try {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      return res.end(built.replaceAll(upstream, origin))
    }
    if (!req.url.startsWith('/heartline/')) {
      res.statusCode = 204
      return res.end()
    }
    const chunks = []
    for await (const data of req) chunks.push(data)
    const raw = Buffer.concat(chunks).toString()
    const data = raw ? JSON.parse(raw) : {}
    const headers = new Headers(req.headers)
    // Simulate the site's official origin inside this isolated Worker only.
    headers.set('Origin', upstream)
    headers.set('CF-IPCountry', 'TW')
    const isTurn = data.op === 'turn'
    if (data.op === 'recover') recovered++
    if (isTurn) {
      assert.equal(headers.get('accept'), 'text/event-stream')
      requests.push({ id: data.id, turn: data.turn, elapsed: data.elapsed })
    }
    const response = await worker.fetch(
      new Request(upstream + req.url, { method: req.method, body: raw || undefined, headers }),
      env,
      { waitUntil: (promise) => jobs.push(promise) },
    )
    res.writeHead(response.status, Object.fromEntries(response.headers))
    for await (const block of response.body) {
      // Lose only the receipt, after the server has already committed turn 2.
      if (isTurn && requests.length === 2 && new TextDecoder().decode(block).includes('"type":"done"')) break
      if (
        isTurn &&
        fault === 'lost' &&
        (!response.headers.get('content-type')?.includes('event-stream') ||
          new TextDecoder().decode(block).includes('"type":"done"'))
      )
        break
      res.write(block)
    }
    res.end()
  } catch (e) {
    problems.push(e.message)
    res.destroy()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
origin = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const p = await browser.newPage({
  locale: 'zh-TW',
  viewport: { width, height: 844 },
  isMobile: width < 600,
  hasTouch: width < 600,
  acceptDownloads: true,
})
p.setDefaultTimeout(12000)
p.on('pageerror', (e) => problems.push(e.message))
p.on('request', (r) => {
  if (r.url().startsWith('http') && !r.url().startsWith(origin + '/')) problems.push('external request')
})
const click = (name) => p.getByTestId(name).click()
const fields = p.locator('textarea:not([readonly])')
const chat = p.locator('.messages')
const read = async () =>
  chat.evaluate((el) => {
    const items = []
    for (const line of el.querySelectorAll('.line')) {
      if (line.classList.contains('me')) items.length = 0
      else if (!line.querySelector('.dots')) items.push(line.querySelector('.bubble').innerText)
    }
    return items
  })
const snap = async (name) => {
  await p.screenshot({ path: output + '/' + name + '.png' })
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
}
const send = async (line) => {
  await fields.waitFor()
  await fields.fill(line)
  await click('send')
  assert.equal(await p.getByTestId('typing').innerText(), '對方正在輸入中...')
  assert.ok(await p.getByTestId('send').isDisabled())
}
try {
  await p.goto(origin)
  await p.getByLabel('遊戲設定').click()
  await p.getByRole('button', { name: '關閉事件' }).click()
  await p.locator('dialog .close').first().click()
  await click('live')
  await click('choose-cloud')
  await click('load-model')
  await p.getByLabel('暱稱', { exact: true }).fill('小雨')
  await p.getByTestId('adult').check()
  await click('find')
  const card = p.locator('.portrait-frame svg.npc-stage')
  for (let i = 0; i < 4 && (await card.getAttribute('data-npc')) !== '2'; i++) await click('pass')
  await click('chat')
  await fields.waitFor()
  await chat.evaluate((el) => {
    const start = performance.now()
    window.timeline = []
    const seen = new WeakSet(el.querySelectorAll('.bubble'))
    new MutationObserver(() => {
      el.querySelectorAll('.bubble:not(.dots)').forEach((node) => {
        if (seen.has(node)) return
        seen.add(node)
        window.timeline.push({ me: !!node.closest('.me'), at: Math.round(performance.now() - start) })
      })
    }).observe(el, { childList: true, subtree: true })
  })
  const line =
    '今添我跟朋友騎腳他車去海編看夕陽，'.padEnd(268, '啊') + '打錯字了，是海邊。騎了三點五公里，你喜歡海嗎？'
  assert.ok([...line].length >= 290 && [...line].length <= 300)
  await send(line)
  assert.equal(await p.locator('textarea').inputValue(), '')
  const left = await p.locator('.stats span').last().innerText()
  await p.waitForTimeout(380)
  assert.deepEqual(await read(), [])
  await snap('typing')
  await chat.getByText(bubbles[0], { exact: true }).waitFor()
  assert.equal(finished, false, 'first bubble must precede model completion')
  await snap('first')
  assert.equal(await p.locator('.stats span').last().innerText(), left)
  if (long) {
    await p.getByText('還在等回覆，計時已暫停').waitFor()
    assert.equal(await p.locator('.stats span').last().innerText(), left)
    await snap('slow')
  }
  await fields.waitFor({ timeout: 48000 })
  assert.deepEqual(await read(), bubbles)
  const times = await p.evaluate(() => window.timeline)
  assert.equal(times.length, 5)
  const gaps = times.slice(1).map((t, i) => t.at - times[i].at)
  assert.ok(gaps.every((gap, i) => gap >= typingDelay(bubbles[i]) - 60))
  assert.ok(gaps[0] < typingDelay(bubbles[0]) + 800 && gaps[1] < typingDelay(bubbles[1]) + 400)
  assert.equal(await p.getByTestId('typing').count(), 0)
  if (long) assert.ok(times.at(-1).at - times[0].at > 25500)
  console.log(
    'PASS streaming, characters',
    line.length,
    'ms from sending',
    times.slice(1).map((x) => x.at - times[0].at),
    'typing delays',
    bubbles.map(typingDelay),
  )
  await snap('complete')
  await send('海浪拍在岸邊的聲音聽起來很療癒')
  await p.locator('.problem').waitFor()
  assert.deepEqual(await read(), [])
  assert.equal(await p.locator('.line.me').count(), 2)
  assert.equal(await p.locator('textarea').inputValue(), '海浪拍在岸邊的聲音聽起來很療癒')
  await snap('lost')
  await p.getByRole('button', { name: /重試/ }).click()
  await fields.waitFor()
  assert.deepEqual(await read(), ['我喜歡聽浪花打在石頭上的聲音。'])
  assert.equal(await p.locator('.line.me').count(), 2)
  assert.deepEqual(requests[1], requests[2])
  assert.equal(attempts.length, 2)
  console.log('PASS lost receipt, one generation, one player message')
  await send('我還喜歡吹海風。')
  await fields.waitFor()
  assert.equal(attempts.length, 4)
  assert.deepEqual(await read(), ['晚風也很舒服呀！', '你比較喜歡早上嗎？'])
  assert.notEqual(attempts[2], attempts[3])
  await snap('fallback')
  assert.deepEqual(attempts, [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'glm-4.7-flash',
  ])
  sqlite.exec("DELETE FROM hl_usage WHERE scope LIKE 'cool:%'")
  fault = 'lost'
  const retry = () => p.getByRole('button', { name: /重試/ }).click()
  await send('昨天晚上我還看到月亮倒映在海面上。')
  await retry()
  await p.getByTestId('recover').waitFor()
  await snap('lost-twice')
  await click('recover')
  await fields.waitFor()
  assert.deepEqual(await read(), ['海面上的月光一定很漂亮。'])
  assert.equal(attempts.length, 5)
  assert.equal(recovered, 1)
  assert.equal(await p.locator('.line.me').count(), 4)
  assert.deepEqual(requests.at(-1), requests.at(-2))
  console.log('PASS two lost receipts, single model call, read-only recovery')
  const before = await p.getByTestId('score').innerText()
  fault = 'busy'
  const unsent = '早上我有去海邊，想看日出。'
  await p.waitForTimeout(1100)
  await send(unsent)
  await p.locator('.problem').waitFor()
  const paused = await p.locator('.stats').innerText()
  await retry()
  await p.getByTestId('recover').waitFor()
  assert.equal(await p.getByTestId('score').innerText(), before)
  assert.equal(await p.locator('.stats').innerText(), paused)
  assert.equal(await p.locator('textarea').inputValue(), unsent)
  assert.equal(await p.locator('.line.me').count(), 5)
  await snap('retained')
  const lastSent = requests.at(-1)
  const nCalls = attempts.length
  await click('recover')
  await fields.waitFor()
  assert.equal(attempts.length, nCalls)
  assert.equal(recovered, 2)
  assert.equal(await fields.inputValue(), unsent)
  assert.equal(await p.locator('.line.me').count(), 4)
  assert.equal(await p.getByTestId('score').innerText(), before)
  assert.equal(await p.locator('.stats').innerText(), paused)
  await snap('restored')
  fault = 'fixed'
  await p.waitForTimeout(550)
  await send('我還是喜歡清晨安靜的天空。')
  await fields.waitFor()
  assert.equal(requests.at(-1).turn, lastSent.turn)
  assert.notEqual(requests.at(-1).id, lastSent.id)
  assert.ok(requests.at(-1).elapsed >= lastSent.elapsed + 480)
  assert.equal(await p.locator('.line.me').count(), 5)
  assert.equal(attempts.length, nCalls + 1)
  assert.deepEqual(await read(), ['我也喜歡清晨安靜的天空。'])
  await snap('resumed')
  console.log('PASS 429 twice, draft restored, game time retained, amended line scored once')

  await click('leave')
  await click('settle')
  await p.getByTestId('result').waitFor()
  const download = p.waitForEvent('download')
  await p.getByRole('button', { name: '下載紀錄' }).click()
  const log = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.equal(log.logs.length, 5)
  assert.equal(
    log.logs.some((row) => row.text === unsent),
    false,
  )
  assert.equal(log.logs[0].text, line)
  assert.deepEqual(log.logs[0].messages, bubbles)
  assert.deepEqual(
    log.logs.map((l) => l.modelId),
    [attempts[0], attempts[1], attempts[3], attempts[4], attempts.at(-1)],
  )
  assert.doesNotMatch(JSON.stringify(log), /先暫時這樣回覆|fake-google|fake-glm|SESSION_SECRET/)
  assert.deepEqual(problems, [])
  console.log('PASS fallback and final report, five scored turns')
} catch (e) {
  await snap('failure')
  console.error(problems)
  throw e
} finally {
  await browser.close()
  server.close()
  await Promise.allSettled(jobs)
  sqlite.close()
}
