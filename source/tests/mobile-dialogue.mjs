// Re-created with synthetic inputs. Do not include a tester recording or their identity.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const site = process.env.SITE_URL || pathToFileURL(resolve('release/Heartline-Offline.html')).href
const old = process.env.LEGACY_CAPTURE === 'yes'
const folder = process.env.EVIDENCE_DIR || 'docs/evidence/mobile-conversation'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
  locale: 'zh-TW',
})
p.setDefaultTimeout(18000)
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 240))
})
const hit = (id) => p.getByTestId(id).click()
const lines = [
  '怎麼突然想去逛市集買花？',
  '我也會繞好多圈，喜歡的東西都很貴哈哈',
  '為什麼突然跳到電影了？',
  '妳現在在忙什麼？',
  '妳剛才好像怪怪的',
  '你一直跳話題',
  '漏掉我啦',
  '又是這句',
]
try {
  const request = await p.goto(site, { waitUntil: 'load', timeout: 60000 })
  if (site.startsWith('https')) {
    assert.equal(request.status(), 200)
    assert.equal(new URL(p.url()).host, new URL(site).host)
  }
  await p.getByLabel('遊戲設定').click()
  await p.getByRole('button', { name: '關閉事件' }).click()
  await p.locator('dialog .close').first().click()
  await hit('demo')
  await p.getByLabel('暱稱', { exact: true }).fill('小雨')
  await p.getByTestId('adult').check()
  await hit('find')
  const who = p.locator('.portrait-frame svg.npc-stage')
  for (let i = 0; i < 4 && (await who.getAttribute('data-npc')) !== '2'; i++) await hit('pass')
  assert.equal(await who.getAttribute('data-npc'), '2')
  await hit('chat')
  const box = p.locator('textarea:not([readonly])')
  const snapshots = []
  for (const [i, line] of lines.entries()) {
    await box.waitFor()
    await box.fill(line)
    await hit('send')
    await p.locator('.line.me').nth(i).waitFor()
    await box.waitFor()
    const turn = await p.locator('.messages').evaluate((el) => {
      const parts = []
      for (const child of el.querySelectorAll('.line')) {
        if (child.classList.contains('me')) parts.length = 0
        else if (!child.querySelector('.dots')) parts.push(child.querySelector('.bubble').innerText)
      }
      return parts
    })
    assert.ok(turn.length)
    snapshots.push(turn)
    if ([2, 7].includes(i)) {
      await p.waitForTimeout(350)
      await p.screenshot({ path: folder + '/turn-' + (i + 1) + '.png' })
    }
    const rect = await box.boundingBox()
    assert.ok(rect && rect.y + rect.height <= 845)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  }
  await hit('leave')
  await hit('settle')
  const download = p.waitForEvent('download')
  await p.getByRole('button', { name: '下載紀錄' }).click()
  const file = await download
  const report = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(report.mode, 'demo')
  assert.equal(report.logs.length, 8)
  assert.deepEqual(
    report.logs.map((l) => l.messages),
    snapshots,
  )
  const history = report.logs.map(({ text, messages, emotion, gesture, delta }) => ({
    text,
    messages,
    emotion,
    gesture,
    delta,
  }))
  await writeFile(
    folder + '/dialogue.json',
    JSON.stringify({ status: request?.status(), history, errors }, null, 2),
  )
  const replies = snapshots.flat().join('')
  const duplicateCount = snapshots.flat().length - new Set(snapshots.flat()).size
  console.log('8 turns, duplicate NPC bubbles:', duplicateCount, 'browser issues:', errors.length)
  if (!old) {
    assert.doesNotMatch(replies, /電影|甜點|穿搭|先休息|我漏掉什麼/)
    assert.match(snapshots[1].join(''), /錢|預算|貴/)
    assert.match(snapshots[2].join(''), /市集/)
    assert.equal(report.logs[2].content, 0)
    assert.equal(duplicateCount, 0)
    assert.deepEqual(errors, [])
  }
  console.log('PASS', old ? 'legacy observation' : 'dialogue repair, snapshots, JSON and viewport')
} finally {
  await browser.close()
}
