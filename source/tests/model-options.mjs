// UI tests exercise an unavailable GPU and a stalled model without fetching weights.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const root = process.env.SITE_URL || 'http://127.0.0.1:4279/'
const out = process.env.EVIDENCE_DIR || 'docs/evidence/browser-options'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const width of [365, 1366]) {
    const ctx = await browser.newContext({
      viewport: { width, height: width < 500 ? 762 : 795 },
      locale: 'zh-TW',
    })
    const p = await ctx.newPage()
    const requests = []
    p.setDefaultTimeout(10000)
    await p.addInitScript({
      content:
        width < 500
          ? 'Object.defineProperty(navigator,"gpu",{value:undefined})'
          : 'Object.defineProperty(navigator,"gpu",{value:{requestAdapter:async()=>({features:new Set(["shader-f16"]),limits:{maxStorageBufferBindingSize:268435456}})}})',
    })
    await p.route('**/engine/heartline-v21.js', async (route) =>
      route.fulfill({ status: 200, contentType: 'text/javascript', body: 'self.onmessage=()=>{}' }),
    )
    await p.route('**/heartline/status', async (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"available":false}' }),
    )
    p.on('request', (r) => {
      if (
        /^https?:/.test(r.url()) &&
        new URL(r.url()).host !== new URL(root).host &&
        !r.url().endsWith('/heartline/status')
      )
        requests.push(r.url().split('?')[0])
    })
    const hit = (id) => p.getByTestId(id).click()
    await p.goto(root, { waitUntil: 'load', timeout: 60000 })
    await hit('live')
    await p.getByTestId('choose-quality').waitFor()
    await p.waitForTimeout(280)
    await p.screenshot({ path: out + '/picker-' + width + '.png' })
    assert.ok(await p.locator('.model-picker').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
    if (width < 500) {
      assert.ok(await p.getByTestId('choose-quality').isDisabled())
      assert.equal(await p.getByTestId('load-model').count(), 0)
    } else {
      await hit('choose-small')
      assert.equal(await p.getByTestId('choose-small').getAttribute('aria-pressed'), 'true')
      await hit('load-model')
      await p.getByRole('button', { name: '取消載入' }).click()
      assert.ok(await p.getByTestId('load-model').isEnabled())
      await hit('load-model')
      await p.locator('.model-progress').waitFor()
      await p.keyboard.press('Escape')
      await p.locator('dialog').first().waitFor({ state: 'hidden' })
      await hit('live')
    }
    await hit('model-demo')
    await p.getByLabel('暱稱', { exact: true }).waitFor()
    assert.deepEqual(requests, [])
    console.log(
      'PASS',
      width,
      'model availability, cancellation or unsupported GPU, explicit practice and no download',
    )
    await ctx.close()
  }
} finally {
  await browser.close()
}
