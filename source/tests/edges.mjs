import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const host = process.env.GAME_ORIGIN || 'http://127.0.0.1:4173'
const out = process.env.EVIDENCE_DIR || 'docs/evidence'
const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const page = await b.newPage({
  reducedMotion: 'reduce',
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const button = (x) => page.getByTestId(x)
const input = page.locator('textarea')
const ready = () => page.locator('textarea:not([readonly])').waitFor()
let now = Date.now()
const time = async (ms) => {
  now += ms
  await page.clock.setFixedTime(new Date(now))
  await page.waitForTimeout(190)
}
async function start(n) {
  await page.goto(host)
  await button('demo').click()
  await page.getByLabel('暱稱', { exact: true }).fill('小雨')
  await button('adult').check()
  await button('find').click()
  for (let i = 0; i < 4; i++) {
    if ((await page.locator('.portrait-frame .npc-stage').getAttribute('data-npc')) === String(n)) break
    await button('pass').click()
  }
  await button('chat').click()
  await ready()
}
async function send(text) {
  await input.fill(text)
  await button('send').click()
}
async function leave() {
  await button('leave').click()
  await button('settle').click()
  await page.locator('.results').waitFor()
}
async function capture(title) {
  await page.screenshot({ path: out + '/' + title + '.png', fullPage: true })
}
page.setDefaultTimeout(9000)
try {
  await fs.mkdir(out, { recursive: true })
  await page.clock.setFixedTime(new Date(now))
  await start(3)
  await send('我也喜歡北海岸，你喜歡看海嗎？')
  await ready()
  await page.locator('.quick').waitFor()
  const score = Number(await button('score').innerText())
  await time(31000)
  assert.match(await page.locator('.quick').innerText(), /已超時/)
  await capture('timeout-npc4')
  await leave()
  assert.equal(Number(await button('result').innerText()), score - 1)
  assert.equal(await page.locator('.turn-row').count(), 1)
  console.log('PASS T08 exit after timeout, NPC04 -1')
  await start(0)
  await send('我也有玩遊戲，你喜歡哪一款？')
  await ready()
  await page.locator('.quick').waitFor()
  await time(31000)
  await send('我剛剛也在玩電玩')
  await ready()
  assert.equal(await page.locator('.quick').count(), 0)
  await send('<img src=x onerror="window.attacked=1">')
  await ready()
  assert.equal(await page.locator('.messages img').count(), 0)
  assert.equal(await page.evaluate(() => window.attacked), undefined)
  await leave()
  assert.match(await page.locator('.turn-row').nth(1).innerText(), /事件 -3/)
  assert.equal(await page.locator('.results img').count(), 0)
  console.log('PASS T08 and T11 NPC01 -3, continue and escape HTML')
  await start(1)
  await time(600001)
  await page.locator('.results').waitFor()
  assert.match(await page.locator('.final-score').innerText(), /時間到了/)
  assert.equal(
    await page
      .locator('.skill strong')
      .allTextContents()
      .then((s) => s.filter((v) => v === 'N/A').length),
    6,
  )
  console.log('PASS T09 automatic end after 10 minutes and all N/A')
  await start(2)
  await send('我也喜歡逛市集，你最近買了什麼？')
  await ready()
  await page.locator('.quick').waitFor()
  const requests = []
  await page.route('**/api/game', async (route) => {
    const body = route.request().postDataJSON()
    if (body.op !== 'turn') return route.continue()
    requests.push(body)
    if (requests.length === 1)
      await route.fulfill({ json: { error: '模擬 429，測試重試', retry: 8 }, status: 429 })
    else await route.continue()
  })
  await time(10000)
  const t = '我平常喜歡去看電影，覺得很療癒。'
  await send(t)
  await page.locator('.problem').waitFor()
  assert.equal(await input.inputValue(), t)
  assert.ok(await page.getByText(/重試/, { exact: false }).last().isDisabled())
  await capture('simulated-429')
  await time(50000)
  await page.locator('.problem button').first().click()
  await ready()
  assert.equal(requests.length, 2)
  assert.deepEqual(requests[0], requests[1])
  await page.unroute('**/api/game')
  assert.match(await page.locator('.stats').innerText(), /09:50/)
  await page.setViewportSize({ width: 375, height: 390 })
  const rect = await input.boundingBox()
  assert.ok(rect.y + rect.height <= 390)
  await capture('keyboard-compact')
  await page.setViewportSize({ width: 375, height: 812 })
  await leave()
  assert.match(await page.locator('.turn-row').nth(1).innerText(), /事件 \+2/)
  assert.equal(await page.locator('.turn-row').count(), 2)
  console.log(
    'PASS T08 T10 frozen retry, 8s delay, retry identical, timely +2 after 50s offline, compact input',
  )
  await start(1)
  for (let i = 0; i < 12; i++) {
    await send('嗨')
    if (i < 11) await ready()
  }
  await page.locator('.results').waitFor()
  assert.match(await page.locator('.final-score').innerText(), /回合用完/)
  assert.equal(await page.locator('.turn-row').count(), 12)
  console.log('PASS T09 all 12 complete and logged')
  await start(3)
  await send('你太廢了吧')
  await ready()
  await send('你真的很廢')
  await page.locator('.results').waitFor()
  assert.match(await page.locator('.final-score').innerText(), /對方決定結束/)
  console.log('PASS T09 explicit NPC termination after repeated insults')
  assert.deepEqual(errors, [])
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(0, 160))
  await capture('test-error')
  throw e
} finally {
  await b.close()
}
