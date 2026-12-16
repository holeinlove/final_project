import { chromium } from 'playwright'

import { paths } from './paths.ts'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const out = process.env.EVIDENCE_DIR || 'docs/evidence'
await mkdir(out, { recursive: true })
const url = process.env.SITE_URL
assert.ok(url)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = [],
  network = []
async function check(n) {
  const mobile = n % 2 === 1
  const ctx = await browser.newContext({
    offline: false,
    viewport: mobile ? { width: 375, height: 812 } : { width: 1366, height: 768 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  const page = await ctx.newPage()
  const click = (key) => page.getByTestId(key).click()
  const snap = async (name) => {
    await page.waitForTimeout(240)
    await page.screenshot({ path: out + '/web-' + name + '.png', fullPage: true })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  }
  page.setDefaultTimeout(35000)
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140))
  })
  page.on('request', (r) => {
    // Allow the hosting provider's first-party challenge files. No player data goes to a third party.
    if (
      /^https?:/.test(r.url()) &&
      (new URL(r.url()).origin !== new URL(url).origin ||
        (r.url() !== new URL(url).href && !new URL(r.url()).pathname.startsWith('/cdn-cgi/')))
    )
      network.push(r.url().slice(0, 80))
  })
  try {
    await page.goto(url, { waitUntil: 'load' })
    await page.locator('.cast-grid').waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.getByTestId('live').count(), 1)
    assert.equal(await page.locator('.portrait-card').count(), 4)
    assert.ok(
      await page
        .locator('.print .environment')
        .first()
        .evaluate((e) => getComputedStyle(e).backgroundImage.startsWith('url("data:')),
    )
    if (n === 0 || n === 1) await snap(n === 1 ? 'mobile-home' : 'home')
    if (n === 0) {
      await click('studio')
      await page.locator('[data-actor="3"]').click()
      await page.locator('[data-mood="excited"]').click()
      await page.waitForTimeout(830)
      await snap('studio')
      await page.locator('.brand').click()
    }
    await page.getByLabel('遊戲設定').click()
    await page.getByRole('button', { name: '關閉事件' }).click()
    await page.locator('dialog .close').first().click()
    await click('demo')
    await page.getByLabel('暱稱', { exact: true }).fill('小雨')
    await page.getByTestId('adult').check()
    await click('find')
    const who = page.locator('.portrait-frame svg.npc-stage')
    for (let k = 0; k < 4 && (await who.getAttribute('data-npc')) !== String(n); k++) await click('pass')
    assert.equal(await who.getAttribute('data-npc'), String(n))
    await click('chat')
    const pending = page.locator('textarea:not([readonly])')
    let count = 0
    for (const line of paths[n]) {
      await pending.waitFor()
      await pending.fill(line)
      await click('send')
      await page.locator('textarea:not([readonly]),.results,.problem').waitFor()
      count++
      if (await page.locator('.problem').count()) throw Error(await page.locator('.problem').innerText())
      if (await page.locator('.results').count()) break
      if (count === 2) await snap('chat-' + n)
    }
    const score = Number(await page.getByTestId('result').innerText())
    assert.equal(score, [84, 81, 83, 85][n])
    assert.equal(await page.locator('.turn-row').count(), count)
    assert.ok((await page.locator('.replay').innerText()).includes(paths[n][0]))
    if (n === 3 || n === 0) await snap('win-' + n)
    await click('again')
    await pending.waitFor()
    assert.equal(await page.getByTestId('score').innerText(), '35')
    console.log('PASS', n + 1, 'turns', count, 'win', score, 'replay score reset')
  } catch (e) {
    console.error('NPC', n + 1, e.message.slice(0, 330), 'console', errors.slice(0, 3))
    await snap('failure-' + n)
    throw e
  } finally {
    await ctx.close()
  }
}
try {
  for (let n = 0; n < 4; n++) await check(n)
  assert.deepEqual(errors, [])
  assert.deepEqual(network, [])
  console.log('PASS public URL in fresh browser contexts')
} finally {
  await browser.close()
}
