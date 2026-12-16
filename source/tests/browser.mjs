import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const host = process.env.GAME_ORIGIN || 'http://127.0.0.1:4197'
const out = process.env.EVIDENCE_DIR || 'docs/evidence'
await fs.mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })
const allErrors = []
async function check(width, height, live = false) {
  const id = live ? 'live' : width < 740 ? 'mobile' : 'desktop'
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 740,
    isMobile: width < 740,
  })
  page.setDefaultTimeout(10000)
  const click = (name) => page.getByTestId(name).click()
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(390)
    const dims = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
      document.documentElement.scrollHeight,
    ])
    console.log(id, name, dims.join('/'))
    await page.screenshot({ path: out + '/' + id + '-' + name + '.png', fullPage: true })
    assert.ok(dims[0] <= dims[1] + 1)
  }
  page.on('pageerror', (e) => allErrors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('console:', m.text().slice(0, 160))
  })
  const calls = []
  page.on('request', (req) => {
    if (req.url().endsWith('/api/game')) calls.push(req.postDataJSON().op)
  })
  try {
    await page.goto(host, { waitUntil: 'domcontentloaded' })
    await page.locator('.cast-grid').waitFor()
    await page.waitForTimeout(710)
    await shot('home')
    await page.locator('.portrait-card').nth(2).click()
    await page.locator('.post-row button').nth(1).click()
    await shot('post')
    await page.getByLabel('關閉生活動態').click()
    await page.locator('dialog .close').first().click()
    await page.getByLabel('遊戲設定').click()
    await page.locator('dialog .seg button').nth(1).click()
    await page.locator('dialog .close').first().click()
    await click(live ? 'live' : 'demo')
    await page.getByLabel('暱稱', { exact: true }).fill('小雨')
    await page.getByTestId('adult').check()
    for (const i of [0, 1, 2, 3, 4]) await page.locator('.hobby-set button').nth(i).click()
    assert.ok(await page.locator('.hobby-set button').nth(5).isDisabled())
    await shot('player')
    await click('find')
    const seen = []
    for (let i = 0; i < 4; i++) {
      const name = await page.locator('.profile-info h2').innerText()
      assert.equal(await page.locator('.post-row button').count(), 3)
      seen.push(name)
      if (i === 0) await shot('match')
      await click('pass')
    }
    assert.equal(new Set(seen).size, 4)
    assert.notEqual(seen.at(-1), await page.locator('.profile-info h2').innerText())
    const target = live ? 0 : 3
    for (let i = 0; i < 4; ++i) {
      if ((await page.locator('.portrait-frame svg.npc-stage').getAttribute('data-npc')) === String(target))
        break
      await click('pass')
    }
    await click('chat')
    await page.locator('textarea:not([readonly])').waitFor()
    await shot('start')
    const input = page.locator('textarea')
    const bounds = await input.boundingBox()
    assert.ok(bounds && bounds.y + bounds.height <= height, 'keyboard field covered')
    assert.ok(await page.getByTestId('send').isDisabled())
    await input.fill('語'.repeat(301))
    assert.ok(await page.getByTestId('send').isDisabled())
    if (width > 740) {
      await input.fill('測')
      await input.dispatchEvent('compositionstart')
      await input.press('Enter')
      await input.dispatchEvent('compositionend')
      await input.press('Shift+Enter')
      assert.ok((await input.inputValue()).includes('\n'))
      assert.equal(calls.filter((x) => x === 'turn').length, 0)
    }
    const sentences = live
      ? [
          '你也玩魔物獵人喔？我最近一直卡在同一隻怪哈哈',
          '對了，我明天有面試，有點緊張',
          '我剛剛提到明天有什麼事，你還記得嗎？',
        ]
      : [
          '我也很喜歡看海！上次在北海岸追夕陽，妳都去哪裡拍照？',
          '我下午去走走，晚點再跟妳分享照片',
          '妳怎麼都不秒回？以後要先跟我報備',
        ]
    for (const [j, text] of sentences.entries()) {
      await input.fill(text)
      if (!j && width >= 740) await input.press('Enter')
      else await click('send')
      if (live && j === 0) await shot('waiting')
      await page.locator('textarea:not([readonly]),.problem').waitFor({ timeout: 32000 })
      if (await page.locator('.problem').count()) throw Error(await page.locator('.problem').innerText())
      assert.equal(calls.filter((x) => x === 'turn').length, j + 1)
      if (!j && !live) {
        await page.locator('.quick').waitFor()
        const ev = await page.locator('.quick strong').innerText()
        assert.ok(ev.includes('60') || ev.includes('59'))
      }
      await page.waitForTimeout(500)
      await shot('chat' + (j + 1))
    }
    console.log(id, (await page.locator('.messages').innerText()).slice(-300))
    await click('leave')
    await click('settle')
    await page.locator('.results').waitFor()
    assert.equal(await page.locator('.turn-row').count(), 3)
    assert.ok((await page.locator('.replay').innerText()).includes(sentences[0]))
    await shot('report')
    if (width > 740) {
      await page.locator('.report-mid').screenshot({ path: out + '/' + id + '-analysis.png' })
      await page
        .locator('.turn-row')
        .last()
        .screenshot({ path: out + '/' + id + '-turn.png' })
      await page.locator('.result-summary').screenshot({ path: out + '/' + id + '-summary.png' })
    }
    await click('again')
    await page.locator('textarea:not([readonly])').waitFor()
    assert.equal(await page.getByTestId('score').innerText(), '35')
    await click('leave')
    await click('settle')
    await click('new')
    await page.locator('.match-grid').waitFor()
    assert.notEqual(
      await page.locator('.portrait-frame svg.npc-stage').getAttribute('data-npc'),
      String(target),
    )
    await page.locator('.brand').click()
    await click('studio')
    await page.locator('[data-actor="2"]').click()
    await page.locator('[data-mood="shy"]').click()
    await page.waitForTimeout(800)
    await shot('studio')
    console.log(id, 'PASS')
  } catch (e) {
    console.log(id, e.message, (await page.locator('body').innerText()).slice(0, 430))
    await page.screenshot({ path: out + '/' + id + '-error.png', fullPage: true })
    allErrors.push(e.message)
  } finally {
    await page.close()
  }
}
try {
  await check(1366, 768)
  await check(375, 812)
  if (process.argv.includes('--live')) await check(1440, 900, true)
} finally {
  await browser.close()
}
assert.deepEqual(allErrors, [])
