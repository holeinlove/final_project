// The game is loaded unmodified in a same-origin frame. The recording adds subtitles outside the frame.
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const web = process.env.RECORD_CLOUD === '1'
const host = web
  ? 'https://holeinlove.github.io/final_project'
  : process.env.GAME_ORIGIN || 'http://127.0.0.1:4173'
if (!web) {
  const info = await (await fetch(host + '/api/status')).json()
  assert.equal(info.provider, 'local')
}
const folder = process.env.RECORD_DIR || 'docs/recording'
await fs.mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-background-timer-throttling'] })
const size = { width: 1366, height: 868 }
const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: folder, size } })
const page = await ctx.newPage()
const video = page.video()
page.setDefaultTimeout(16000)
await page.route(host + '/film', (route) =>
  route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><style>
@font-face{font-family:game;src:url('${web ? './assets/game.woff2' : '/game.woff2'}');font-weight:100 900}
*{box-sizing:border-box;margin:0}body{background:#31263f;color:#fffaf1;font:500 24px/1.5 game,'Microsoft JhengHei'}
iframe{display:block;width:1366px;height:768px;border:none;background:#fff6ef}section{height:100px;display:flex;align-items:center;gap:26px;padding:0 55px}
b{font:800 21px game,'Microsoft JhengHei';padding:8px 18px;border-radius:30px;background:#f67989;white-space:nowrap;color:#25192c}</style>
<iframe src="./"></iframe><section><b>Heartline</b><p>用 12 回合練習接話，從每一句回覆認識自己的聊天習慣。</p></section></html>`,
  }),
)
await page.goto(host + '/film')
const f = page.frameLocator('iframe')
const nap = (ms) => page.waitForTimeout(ms)
const click = (key) => f.getByTestId(key).click()
const notes = []
const start = Date.now()
async function caption(title, description) {
  const sec = ((Date.now() - start) / 1000).toFixed(1)
  console.log(sec, title)
  notes.push([sec, title, description])
  await page.locator('section').evaluate(
    (el, txt) => {
      el.firstChild.textContent = txt[0]
      el.lastChild.textContent = txt[1]
    },
    [title, description],
  )
}
async function match(mode, n) {
  await click(mode)
  if (web && mode === 'live') {
    await f.getByTestId('choose-cloud').waitFor()
    await caption('03  模型選擇', '預設用 Gemini 3.5 Flash-Lite。當局文字會交給雲端模型，請只用虛構資料。')
    await nap(4100)
    await click('choose-cloud')
    await click('load-model')
    await caption(
      '04  玩家檔案',
      '先設定暱稱與興趣，再從生活動態找話題。公開網站免登入，限年滿 18 歲使用雲端聊天。',
    )
  }
  await f.getByLabel('暱稱', { exact: true }).pressSequentially('小雨', { delay: 160 })
  await f.locator('.hobby-set button').nth(3).click()
  await f.locator('.hobby-set button').nth(5).click()
  await f.getByTestId('adult').check()
  await nap(mode === 'live' ? 1700 : 550)
  await click('find')
  for (let i = 0; i < 5; i++) {
    await nap(mode === 'live' ? 940 : 440)
    if ((await f.locator('.portrait-frame .npc-stage').getAttribute('data-npc')) === String(n)) return
    await click('pass')
  }
  throw Error('not matched')
}
async function talk(text, pace = 54, rest = 1500) {
  const field = f.locator('textarea:not([readonly])')
  await field.waitFor()
  await field.pressSequentially(text, { delay: pace })
  await nap(400)
  await click('send')
  await f.locator('.results,textarea:not([readonly]),.problem').waitFor({ timeout: 30000 })
  if (await f.locator('.problem').count()) throw Error('Model failed')
  await nap(rest)
}
try {
  await f.locator('.cast-grid').waitFor()
  await nap(3200)
  await caption('01  設計動機', '不知道怎麼開話題？這裡有四位虛構成年角色，各有自己的興趣、說話節奏和界線。')
  for (let n = 0; n < 4; n++) {
    await f.locator('.portrait-card').nth(n).hover()
    await nap(900)
  }
  await click('studio')
  await caption('02  角色動作', '四個分層 SVG 角色，每人有十種反應。眉眼、頭部、手臂和道具會一起變化。')
  for (const [n, m] of [
    [0, 'confused'],
    [1, 'excited'],
    [2, 'shy'],
    [3, 'angry'],
  ]) {
    await f.locator('[data-actor="' + n + '"]').click()
    await f.locator('[data-mood="' + m + '"]').click()
    await nap(1550)
  }
  await f.locator('.brand').click()
  if (web) {
    await match('live', 2)
    await f.locator('.post-row button').first().click()
    await caption('05  找到話題', '配對可以換下一位。先從芷晴的動態找到聊天線索，試著分享自己的故事。')
    await nap(3400)
    await f.getByLabel('關閉生活動態').click()
    await click('chat')
    await caption(
      '06  即時聊天',
      '自由輸入訊息，角色依內容改變表情與動作。計時會在等待模型與對話播放時暫停。',
    )
    await talk('你說在市集繞了好幾圈，最後有買花嗎？', 75, 2450)
    await caption('07  提供線索', '把收禮人和物品放進對話，下一輪再更正細節。')
    await talk('我倒是買了條藍色圍巾要送妹妹，她下週生日。', 67, 2450)
    await talk('更正一下，是綠色的圍巾，剛剛打錯了。', 69, 1900)
    await caption(
      '08  記憶測試',
      '讓角色說出收禮人、物品和顏色，觀察她記得的是原本的說法，還是更正後的版本。',
    )
    await talk('考考你，我要送誰什麼顏色的禮物？', 70, 3150)
    await click('leave')
    await nap(700)
    await click('settle')
    await f.locator('.results').waitFor()
    await caption(
      '09  逐句檢討',
      '程式負責評分。結算會顯示六項能力、每輪評語和建議，沒有觀察到的項目會保留 N/A。',
    )
    await nap(3050)
    await f.locator('.turn-row').last().scrollIntoViewIfNeeded()
    await nap(2950)
  } else {
    await caption('03  配對', '設定暱稱和興趣。配對順序隨機，想認識下一位就按 Pass。')
    await match('live', 0)
    await f.locator('.post-row button').first().click()
    await caption('04  找到話題', '先觀察對方的生活動態。宇哲喜歡打電動，就從自己卡關的經驗說起。')
    await nap(2500)
    await f.getByLabel('關閉生活動態').click()
    await click('chat')
    await caption('05  即時 AI', '本機 Qwen3-4B 讀取自由輸入的訊息，回傳角色對白、情緒和行為標籤。')
    await talk('你也玩魔物獵人喔？我最近一直卡在同一隻怪哈哈', 75, 2200)
    await caption('06  對話記憶', '玩家先提到明天的面試，接著換個問法，觀察角色能否記住細節。')
    await talk('對了，我明天要去面試，有點緊張。', 76, 2100)
    await talk('還記得我剛提到明天有什麼事嗎？', 68, 2400)
    await caption('07  界線反應', '故意用一句冒犯的話，觀察角色如何回應，以及攻略指數如何變化。')
    await talk('每天都打電動，你也太廢了吧', 85, 2400)
    await click('leave')
    await nap(780)
    await click('settle')
    await f.locator('.results').waitFor()
    await caption('08  六維檢討', '即使主動離開也有回顧。沒有觀察到的能力保留 N/A，避免把缺少證據算成零分。')
    await nap(3100)
    await f.locator('.turn-row').last().scrollIntoViewIfNeeded()
    await caption('09  逐句回放', '對照原句和 NPC 的反應，找出扣分原因，再看看下次可以怎麼改說。')
    await nap(4400)
  }
  await f.locator('.home-again').click()
  await caption('10  規則示範', '切換為規則練習，不必連線到模型，仍能使用同一套評分與限時事件。')
  await match('demo', 3)
  await click('chat')
  const lines = [
    '我也喜歡看海！那張北海岸照片是傍晚拍的嗎？',
    '我覺得獨自散步很放鬆，你最喜歡去哪條步道？',
    '我今天也拍了夕陽，晚點再跟你分享照片。',
    '我覺得留點時間做自己喜歡的事很重要，你怎麼看？',
    '辛苦了，想休息就好好休息，晚點有空再聊。',
    '聽起來你有自己的節奏，我也很珍惜這種感受。',
    '對我來說，兩個人能分享生活也保有各自的興趣很重要。',
    '我希望能彼此支持，忙的時候也不用擔心漏掉訊息。',
    '我覺得聊這些很自在，你認為舒服的相處方式是什麼？',
    '我想週末去逛書店，有空一起喝咖啡嗎？不方便也沒關係。',
  ]
  for (let j = 0; j < lines.length; j++) {
    if (await f.locator('.results').count()) break
    if (j === 1)
      await caption('11  秒讀秒回', '觸發秒讀秒回時，從最後一則泡泡出現開始倒數。準時回覆加 2 分。')
    if (j === 3) await caption('12  接住情緒', '留意對方的感受，適時留給她空間。正向交流不一定馬上換來笑容。')
    if (j === 5)
      await caption('13  互相分享', '計分由程式執行。從 35 分開始，12 回合、10 分鐘內達到 80 分即可通關。')
    await talk(lines[j], 33, 1250)
  }
  await f.locator('.results').waitFor()
  assert.ok(Number(await f.getByTestId('result').innerText()) >= 80)
  await caption('14  通關', '事件分獨立列出。過關只代表達成遊戲目標，無法推斷真人的好感或同意。')
  await nap(3800)
  await f.locator('.brand').click()
  await caption('Heartline', '練習分享、傾聽和尊重界線。模型有時會誤判語氣，回顧時仍需自己判斷。')
  await nap(3800)
  await fs.writeFile(folder + '/captions.json', JSON.stringify(notes, null, 2))
} finally {
  await ctx.close()
  await browser.close()
  console.log(await video.path())
}
