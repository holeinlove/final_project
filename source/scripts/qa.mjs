import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome', headless: true })
const page = await b.newPage({
  viewport: { width: +process.argv[2] || 1900, height: +process.argv[3] || 960 },
})
page.on('pageerror', (e) => console.log(e.message))
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 300))
})
await page.goto('http://127.0.0.1:4197/' + (process.argv[4] || ''), {
  timeout: 60000,
  waitUntil: 'domcontentloaded',
})
await page.waitForSelector('.npc-stage', { timeout: 10000 }).catch(() => {})
await page.waitForTimeout(1000)
console.log((await page.locator('body').innerText()).slice(0, 420))
await page.screenshot({ path: '../qa/' + (process.argv[5] || 'sh') + '.png', fullPage: true })
await b.close()
