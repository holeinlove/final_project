// Inspect actual intermediate SVG transforms as well as all 40 resting frames.
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const host = process.env.GAME_ORIGIN || 'http://127.0.0.1:4197'
const out = process.env.EVIDENCE_DIR || 'docs/evidence'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const page = await browser.newPage({ viewport: { width: 1120, height: 850 } })
const results = []
try {
  await page.goto(host + (host.startsWith('file:') ? '#studio' : '/#studio'))
  const scene = page.locator('.studio-scene')
  const rig = scene.locator('.npc-stage')
  await scene.waitFor()
  for (let n = 0; n < 4; n++) {
    await page.locator('[data-actor="' + n + '"]').click()
    for (const btn of await page.locator('[data-mood]').all()) {
      await btn.click()
      const m = await btn.getAttribute('data-mood')
      await page.getByRole('button', { name: '重播' }).click()
      const key = await rig.getAttribute('data-action')
      assert.equal(await rig.getAttribute('data-emotion'), m)
      assert.equal(await rig.getAttribute('data-npc'), String(n))
      const { frames, facialFrames } = await rig.evaluate(async (svg) => {
        const t = performance.now(),
          seen = new Set(),
          eyeAndMouth = new Set()
        while (performance.now() - t < 940) {
          seen.add(
            Array.from(svg.querySelectorAll('g[transform]'), (x) => x.getAttribute('transform')).join('/'),
          )
          const head = svg.querySelector('.head')
          eyeAndMouth.add(
            Array.from(
              head.querySelectorAll('[transform], [opacity]'),
              (e) => e.getAttribute('transform') || e.getAttribute('opacity'),
            ).join('/'),
          )
          await new Promise((resolve) => requestAnimationFrame(resolve))
        }
        return { frames: seen.size, facialFrames: eyeAndMouth.size }
      })
      assert.ok(frames > 3, n + ' ' + m + ' motion missing ' + frames)
      assert.ok(facialFrames > 3, n + ' ' + m + ' no facial change')
      results.push({ n, m, key, frames, facialFrames })
      await fs.mkdir(out + '/frames', { recursive: true })
      await scene.screenshot({ path: out + '/frames/' + n + '-' + m + '.png' })
    }
    console.log('Animator', n, results.length)
  }
  await page.getByTestId('slow').click()
  await page.locator('[data-mood="shy"]').click()
  await page.waitForTimeout(930)
  const pausedFrame = await rig.innerHTML()
  await page.waitForTimeout(225)
  assert.notEqual(pausedFrame, await rig.innerHTML(), 'half speed should still be moving')
  assert.equal(await page.getByTestId('slow').getAttribute('aria-pressed'), 'true')
  await page.getByTestId('slow').click()
  await page.getByRole('button', { name: '連續預覽' }).click()
  await page.waitForTimeout(2290)
  assert.equal(await rig.getAttribute('data-emotion'), 'affection')
  await page.getByRole('button', { name: '暫停' }).click()
  console.log('PASS: face, slow playback, automatic sequence')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('[data-mood=shy]').click()
  const f = await rig.innerHTML()
  await page.waitForTimeout(450)
  assert.equal(f, await rig.innerHTML(), 'reduced motion visibly changed')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.check input').check()
  await page.locator('[data-mood=excited]').click()
  const still = await rig.innerHTML()
  await page.waitForTimeout(420)
  assert.equal(still, await rig.innerHTML(), 'explicit motion off')
  await fs.writeFile(out + '/animation.json', JSON.stringify(results, null, 2))
  console.log('PASS: 40 actions and both reduced motion options')
} finally {
  await browser.close()
}
