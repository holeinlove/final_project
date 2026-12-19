import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.SITE_URL || 'http://127.0.0.1:4270/'
const output = process.env.EVIDENCE_DIR || 'docs/evidence/class-local'
mkdirSync(output, { recursive: true })
const issues = []
const browser = await chromium.launch({ channel: 'chrome' })
const record = []
try {
  for (const width of [1366, 375]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 375 ? 812 : 768 },
      acceptDownloads: true,
      isMobile: width === 375,
      hasTouch: width === 375,
    })
    const p = await context.newPage()
    p.setDefaultTimeout(30000)
    p.on('pageerror', (e) => issues.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text().slice(0, 150))
    })
    const snap = async (key) => {
      await p.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((i) => i.decode()))
      })
      await p.waitForTimeout(190)
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        key + ' overflow',
      )
      await p.screenshot({ path: output + '/' + key + '-' + width + '.png', fullPage: true })
    }
    const r = await p.goto(base, { timeout: 60000 })
    assert.equal(r.status(), 200)
    await p.locator('.course-links').waitFor()
    assert.equal(await p.locator('.portrait-card').count(), 4)
    await snap('home')
    await p.locator('.course-links a[href="./downloads.html"]').click()
    await p.locator('.sheet').waitFor()
    await snap('download')
    if (width === 1366) {
      for (const file of [
        'Heartline.html',
        'Heartline-cloud.html',
        'Heartline-conversation.html',
        'Heartline-portable.zip',
        'Heartline-spec.md',
      ]) {
        const download = p.waitForEvent('download', { timeout: 60000 })
        await p
          .locator('a[download][href="' + file + '"]')
          .first()
          .click()
        const got = await download
        const local = readFileSync('.data/course/' + file),
          received = readFileSync(await got.path())
        assert.deepEqual(
          createHash('sha256').update(received).digest('hex'),
          createHash('sha256').update(local).digest('hex'),
          file,
        )
        record.push({ file, bytes: received.length, verified: true })
        console.log('Verified download', file, received.length)
      }
    }
    await p.getByRole('link', { name: '查看實測' }).click()
    await p.locator('.experiment:visible').waitFor()
    // The first visible card precedes a large inline screenshot. Don't
    // interrupt its HTML download when switching to offline verification.
    const initial = await p.evaluate(() => [
      document.readyState,
      document.querySelectorAll('.experiment:not([hidden]) li').length,
    ])
    await p.waitForLoadState('load', { timeout: 60000 })
    console.log(
      'Cloud page on first paint / after load',
      initial,
      await p.locator('.experiment:visible li').count(),
    )
    const selectors = p.locator('.cases button')
    assert.equal(await selectors.count(), 4)
    await context.setOffline(true)
    for (const [i, size] of [8, 6, 5, 1].entries()) {
      await selectors.nth(i).click()
      const article = p.locator('.experiment:visible')
      assert.equal(await article.count(), 1)
      assert.equal(await article.locator('li').count(), size)
      await article.locator('summary').click()
      assert.ok((await article.locator('li').first().innerText()).includes('玩家'))
      await article.locator('summary').click()
      assert.ok((await article.locator('figure img').evaluate((img) => img.naturalWidth)) > 300)
      if (i === 0 || i === 1) await snap('cloud-' + i)
      if (width === 1366) {
        const grab = p.waitForEvent('download')
        await article.getByRole('link', { name: '下載完整截圖' }).click()
        const screenshot = await grab
        const dir = ['gemini', 'pet', 'camera', 'glm-verified'][i]
        const original = readFileSync(
          '.data/course/evidence/v2.2/' + dir + '/turn-' + (i === 3 ? '1' : '5') + '.png',
        )
        assert.ok(readFileSync(await screenshot.path()).equals(original))
      }
    }
    await context.setOffline(false)
    console.log('Verified four cloud examples offline', width)
    await p.goto(new URL('downloads.html', base).href)
    await p.getByRole('link', { name: '線上閱讀' }).click()
    await p.waitForLoadState('load')
    await p.locator('#version').waitFor()
    await p.waitForFunction(
      () =>
        document.readyState === 'complete' &&
        document.images.length >= 2 &&
        [...document.images].every((img) => img.complete && img.naturalWidth > 0),
    )
    await snap('model')
    if (width === 1366) {
      await context.setOffline(true)
      for (let i = 0; i < 6; i++) {
        await p.selectOption('#version', { index: i })
        for (let k = 0; k < 4; k++) {
          await p.selectOption('#person', { index: k })
          for (let j = 0; j < 3; j++) {
            await p.selectOption('#case', { index: j })
            assert.ok((await p.locator('#question').innerText()).length)
            const raw = await p.locator('#raw').textContent()
            assert.ok(JSON.parse(raw).messages.length)
            await p.locator('#pose').evaluate((el) => el.decode())
          }
        }
      }
      await context.setOffline(false)
      console.log('72 traces with offline images passed')
    }
    await p.goto(base + '#studio')
    await p.locator('[data-actor="2"]').click()
    await p.locator('[data-mood="shy"]').click()
    await snap('theater')
    await context.close()
  }
  assert.deepEqual(issues, [])
  writeFileSync(
    output + '/downloads.json',
    JSON.stringify({ url: base, record, recordsVerified: 72, widths: [1366, 375], issues }, null, 2),
  )
  console.log('PASS', base)
} finally {
  await browser.close()
}
