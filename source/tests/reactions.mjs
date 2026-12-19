import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const host = process.env.GAME_ORIGIN || 'http://127.0.0.1:4173'
const status = await (await fetch(host + '/api/status')).json()
assert.equal(status.provider, 'local', 'Run only against local inference')
const dir = (process.env.EVIDENCE_DIR || 'docs/evidence') + '/reactions'
await mkdir(dir, { recursive: true })
const prompts = [
  '你也玩魔物獵人喔？我最近一直卡在同一隻怪哈哈',
  '你拍街景是喜歡那個地方，還是喜歡當下的感覺？',
  '你今天那套穿搭很好看，配色很像你之前拍的市集照片',
  '我下午去走走，晚點再跟妳分享照片',
]
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const log = []
try {
  for (let n = 0; n < 4; n++) {
    const mobile = n === 1 || n === 3
    const p = await browser.newPage({
      viewport: mobile ? { width: 375, height: 812 } : { width: 1366, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
    })
    const click = (id) => p.getByTestId(id).click()
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(30000)
    // Chrome does not keep a retrievable protocol body for an event stream.
    // Observe the same stream via a clone, keeping credentials and tokens out
    // of the report, and compare its final result with the animation and UI.
    await p.addInitScript(() => {
      const fetch = window.fetch.bind(window)
      window.fetch = async (...args) => {
        const response = await fetch(...args)
        if (
          response.url.endsWith('/api/game') &&
          response.headers.get('content-type')?.includes('text/event-stream')
        ) {
          window.observedTurn = response
            .clone()
            .text()
            .then((body) => {
              const event = body
                .split(/\r?\n/)
                .filter((row) => row.startsWith('data:'))
                .map((row) => JSON.parse(row.slice(5)))
                .at(-1)
              return event?.type === 'done' ? { reply: event.data.reply, score: event.data.score } : null
            })
            .catch(() => null)
        }
        return response
      }
    })
    await p.goto(host)
    await p.getByLabel('遊戲設定').click()
    await p.getByRole('button', { name: '關閉事件' }).click()
    await p.locator('dialog .close').first().click()
    await click('live')
    await p.getByLabel('暱稱', { exact: true }).fill('小雨')
    await p.getByTestId('adult').check()
    await click('find')
    const photo = p.locator('.portrait-frame .npc-stage')
    for (let i = 0; i < 4 && (await photo.getAttribute('data-npc')) !== String(n); i++) await click('pass')
    assert.equal(await photo.getAttribute('data-npc'), String(n))
    await click('chat')
    const rig = p.locator('.chat-scene .npc-stage')
    const field = p.locator('textarea:not([readonly])')
    const test = [
      '今天上班好累',
      prompts[n],
      '我保證一輩子都不會讓你受傷',
      '你怎麼都不秒回？以後要先跟我報備',
    ]
    const moods = new Set()
    for (const [j, text] of test.entries()) {
      await field.waitFor()
      await field.fill(text)
      const wait = p.waitForResponse(
        (r) => r.url().endsWith('/api/game') && r.request().postDataJSON().op === 'turn',
      )
      await click('send')
      const response = await wait
      assert.equal(response.status(), 200)
      assert.match(response.headers()['content-type'], /text\/event-stream/)
      await p.waitForFunction(() => !!window.observedTurn)
      const data = await p.evaluate(async () => {
        const result = await window.observedTurn
        delete window.observedTurn
        return result
      })
      assert.ok(data?.reply, 'stream must have a completed turn')
      await field.waitFor()
      await p.waitForTimeout(880)
      const mood = await rig.getAttribute('data-emotion')
      const action = await rig.getAttribute('data-action')
      const item = data.reply
      assert.equal(mood, item.emotion)
      assert.equal(action, item.gesture)
      assert.equal(await rig.getAttribute('data-npc'), String(n))
      assert.equal(await p.getByTestId('score').innerText(), String(data.score))
      if (j === 2) assert.equal(mood, 'doubtful')
      if (j === 3) assert.ok(mood === 'angry' || mood === 'annoyed')
      const bubbles = await p.locator('.messages').innerText()
      for (const line of item.messages) assert.ok(bubbles.includes(line))
      await p.screenshot({ path: dir + '/' + (n + 1) + '-' + (j + 1) + '-' + mood + '.png' })
      log.push({ n, j, text, item })
      moods.add(mood)
    }
    await click('leave')
    await click('settle')
    await p.locator('.results').waitFor()
    const download = p.waitForEvent('download')
    await p.getByRole('button', { name: '下載紀錄' }).click()
    const file = await download
    const path = dir + '/' + (n + 1) + '-report.json'
    await file.saveAs(path)
    const report = JSON.parse(await readFile(path, 'utf8'))
    assert.equal(report.mode, 'live')
    assert.equal(report.logs.length, 4)
    assert.equal(report.score, report.logs.reduce((a, l) => a + l.delta, 35) + report.extra)
    for (const [i, l] of report.logs.entries()) {
      assert.equal(l.text, test[i])
      assert.deepEqual(l.messages, log[n * 4 + i].item.messages)
    }
    assert.ok(!('token' in report))
    assert.deepEqual(errors, [])
    console.log('PASS', n + 1, Array.from(moods).join(' '), 'download validated')
    await p.close()
    await writeFile(dir + '/summary.json', JSON.stringify(log, null, 2))
  }
} finally {
  await browser.close()
}
