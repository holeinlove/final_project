// Explicit opt-in test. First use downloads the selected model to a dedicated
// Chrome test profile. It never uses the player's Chrome profile or chat log.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const site = process.env.SITE_URL || 'http://127.0.0.1:4279/'
const model = process.env.TEST_DEVICE || 'quality'
const cloud = ['cloud', 'glm'].includes(model)
const gateway = 'heartline-chat-tw-play.kting0722.chatgpt.site'
const responses = []

const n = Number(process.env.TEST_NPC ?? 2)
const folder = process.env.EVIDENCE_DIR || 'docs/evidence/device-' + model
const ask = process.env.TEST_LINES
  ? JSON.parse(process.env.TEST_LINES)
  : [
      '那你為什麼沒有買啊？',
      '我跟你一樣每次都繞很多圈，太多喜歡的東西，偏偏都好貴',
      '我倒是買了條藍色圍巾給妹妹，因為下週她生日',
      '她最喜歡藍色了，可是最近天氣很熱，送這個好像不適合？',
      '你記得我要送誰什麼嗎？',
      '欸我剛發現我坐火車坐過站了，超糗',
      '猜我為什麼會坐過站哈哈',
      '因為一直跟你聊天啊',
    ]
await mkdir(folder, { recursive: true })
const browser = await chromium.launchPersistentContext(resolve(process.env.QA_PROFILE || '.data/qa-device'), {
  channel: 'chrome',
  headless: true,
  viewport: { width: Number(process.env.QA_WIDTH || 1366), height: Number(process.env.QA_HEIGHT || 812) },
  locale: 'zh-TW',
})
const p = browser.pages()[0] || (await browser.newPage())
const errors = [],
  network = [],
  hosts = new Set()
let approved = false,
  started = false
p.setDefaultTimeout(30000)
p.on('pageerror', (e) => errors.push(e.message.slice(0, 125)))
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text().split('?')[0].slice(0, 138))
    console.log('console', errors.at(-1))
  }
})
browser.on('request', (q) => {
  if (!/^https?:/.test(q.url())) return
  const { host, pathname } = new URL(q.url())
  hosts.add(host)
  if (
    !approved &&
    (/engine\//.test(pathname) || (host !== new URL(site).host && !pathname.endsWith('/heartline/status')))
  )
    network.push('early ' + host)
  if (started && !pathname.startsWith('/cdn-cgi/'))
    network.push(q.method() + ' ' + host + pathname.slice(0, 60))
})
// Chrome can discard a streaming response body before CDP r.text() reads
// it. Observe frame timing on a cloned stream inside this isolated QA page.
// Keep only model labels, event counts and timings, never an opaque receipt.
if (cloud)
  await p.addInitScript((gateway) => {
    window.qaReads = []
    const original = window.fetch.bind(window)
    window.fetch = async (...args) => {
      const start = performance.now()
      const response = await original(...args)
      if (
        String(args[0]) !== 'https://' + gateway + '/heartline/game' ||
        !response.headers.get('content-type')?.includes('text/event-stream')
      )
        return response
      const copy = response.clone()
      window.qaReads.push(
        (async () => {
          const reader = copy.body.getReader(),
            decoder = new TextDecoder()
          let buffer = '',
            previews = 0,
            first = 0
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split(/\r?\n/)
            buffer = lines.pop()
            for (const line of lines) {
              if (!line.startsWith('data: ')) continue
              const e = JSON.parse(line.slice(6))
              const ms = Math.round(performance.now() - start)
              if (e.type === 'preview' && e.messages.length) {
                previews++
                first ||= ms
              }
              if (e.type === 'done') {
                void reader.cancel().catch(() => {})
                return {
                  previews,
                  first,
                  done: ms,
                  model: e.data.reply?.modelId,
                  bubbles: e.data.reply?.messages.length,
                }
              }
              if (e.type === 'error') return { status: e.status }
            }
          }
          return { incomplete: true }
        })().catch(() => ({ incomplete: true })),
      )
      return response
    }
  }, gateway)
const click = (id) => p.getByTestId(id).click()
const snap = async (name) => {
  await p.waitForTimeout(260)
  await p.screenshot({ path: folder + '/' + name + '.png' })
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
}
const turns = []
try {
  if (process.env.STAGE_HTML === '1' && new URL(site).href === 'https://holeinlove.github.io/final_project/')
    await p.route(site, (route) =>
      route.fulfill({ path: '.data/static/index.html', contentType: 'text/html; charset=utf-8' }),
    )
  const r = await p.goto(site, { timeout: 60000, waitUntil: 'load' })
  assert.equal(r.status(), 200)
  await p.getByLabel('遊戲設定').click()
  await p.getByRole('button', { name: '關閉事件' }).click()
  await p.locator('dialog .close').first().click()
  await click('live')
  await p.getByTestId('choose-' + model).waitFor()
  await snap('options')
  assert.ok(await p.getByTestId('choose-' + model).isEnabled())
  if (model === 'cloud')
    assert.equal(await p.getByTestId('choose-cloud').getAttribute('aria-pressed'), 'true')
  await click('choose-' + model)
  approved = true
  await click('load-model')
  const player = p.getByLabel('暱稱', { exact: true })
  const ready = player.or(p.locator('.model-problem'))
  const loadStart = Date.now()
  await ready.waitFor({ timeout: 900000 })
  if (!(await player.isVisible())) throw Error(await p.locator('.model-problem').innerText())
  console.log('ready', model, Date.now() - loadStart, 'ms')
  await player.fill('小雨')
  await p.getByTestId('adult').check()
  await click('find')
  const card = p.locator('.portrait-frame svg.npc-stage')
  for (let i = 0; i < 4 && (await card.getAttribute('data-npc')) !== String(n); i++) await click('pass')
  assert.equal(await card.getAttribute('data-npc'), String(n))
  await click('chat')
  const input = p.locator('textarea:not([readonly])')
  const issue = p.locator('.problem')
  const report = p.getByTestId('settle')
  started = true
  for (const [i, line] of ask.entries()) {
    await input.waitFor()
    await input.fill(line)
    const before = Date.now()
    await click('send')
    await p.locator('.line.me').nth(i).waitFor()
    await input.or(issue).or(report).first().waitFor({ timeout: 95000 })
    if (await issue.isVisible()) {
      await snap('error')
      throw Error(await issue.innerText())
    }
    const reply = await p.locator('.messages').evaluate((el) => {
      const parts = []
      for (const child of el.querySelectorAll('.line')) {
        if (child.classList.contains('me')) parts.length = 0
        else if (!child.querySelector('.dots')) parts.push(child.querySelector('.bubble').innerText)
      }
      return parts.join(' ')
    })
    const record = {
      text: line,
      reply,
      source: (await p.locator('.chat-top p').first().innerText()).trim(),
      ms: Date.now() - before,
      score: await p.getByTestId('score').innerText(),
    }
    console.log(i + 1, reply, record.ms, record.source)
    assert.ok(reply)
    turns.push(record)
    if ([1, 4, ask.length - 1].includes(i)) await snap('turn-' + (i + 1))
    if (await report.isVisible()) break
  }
  const duplicates = turns.length - new Set(turns.map((t) => t.reply)).size
  assert.equal(duplicates, 0)
  if (cloud) {
    assert.ok(
      network.every((q) => q === 'POST ' + gateway + '/heartline/game'),
      'Unexpected browser requests',
    )
    const frames = await p.evaluate(() => Promise.all(window.qaReads))
    console.log('SSE frames', JSON.stringify(frames))
    assert.ok(frames.every((f) => !f.incomplete && !f.status))
    for (const frame of frames) responses.push(frame.model)
    assert.equal(responses.length, turns.length)
    if (model === 'glm') assert.ok(responses.every((id) => id === 'glm-4.7-flash'))
    assert.ok([...hosts].every((h) => h === gateway || h === new URL(site).host))
    if (await p.getByTestId('leave').isVisible()) {
      await click('leave')
      await click('settle')
    }
    await p.getByTestId('result').waitFor()
    await snap('summary')
    const download = p.waitForEvent('download')
    await p.getByRole('button', { name: '下載紀錄' }).click()
    const log = JSON.parse(await readFile(await (await download).path(), 'utf8'))
    assert.equal(log.mode, 'live')
    assert.equal(log.logs.length, turns.length)
    assert.deepEqual(
      log.logs.map((row) => row.text),
      turns.map((row) => row.text),
    )
    assert.deepEqual(
      log.logs.map((row) => row.messages.join(' ')),
      turns.map((row) => row.reply),
    )
    assert.deepEqual(
      log.logs.map((row) => row.modelId),
      responses,
    )
    assert.doesNotMatch(JSON.stringify(log), /SESSION_SECRET|ZAI_API_KEY|chat_API|Authorization|"token":/i)
    assert.ok(network.every((q) => q === 'POST ' + gateway + '/heartline/game'))
    console.log('Verified result, actual models and player transcript, score', log.score)
  } else assert.deepEqual(network, [])
  assert.deepEqual(errors, [])
} finally {
  console.log('Hosts', Array.from(hosts).join(', '), 'requests during play', network.length)
  await writeFile(
    folder + '/turns.json',
    JSON.stringify({ model, n, turns, errors, responses, network, hosts: [...hosts] }, null, 2),
  )
  await browser.close()
}
