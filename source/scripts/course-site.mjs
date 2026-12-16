import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs'
import { resolve, dirname, basename } from 'node:path'
import assert from 'node:assert/strict'
// Explicit public allowlist. Personal logs, environment files and player
// recordings are intentionally absent. Build in the local game checkout.
const root = resolve('.data/course')
function save(name, body) {
  mkdirSync(dirname(resolve(root, name)), { recursive: true })
  writeFileSync(resolve(root, name), body)
}
function copy(file, to = file) {
  const target = resolve(root, to)
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(file, target)
}
const read = (file) => readFileSync(file, 'utf8')
const image = (file) =>
  'data:image/' +
  (file.endsWith('.svg') ? 'svg+xml' : 'png') +
  ';base64,' +
  readFileSync(file).toString('base64')
const repo = 'https://github.com/holeinlove/final_project'
const url = 'https://holeinlove.github.io/final_project/'
const web = read('.data/static/index.html')
const safe = (s) => {
  if (
    /(?:[a-z]:\\\\?Users\\\\?|\\\\\\\\\d+\.)|gsk_[0-9A-Za-z]{10}|gh[pousr]_[A-Za-z0-9]{10,}|github_pat_\w{20}|Bearer [A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9]{25}/i.test(
      s,
    )
  )
    throw Error('Private data detected')
}
safe(web)
save('index.html', web)
for (const name of [
  'heartline-v21.js',
  'mlc-v0289.js',
  'traditional.js',
  'mlc-LICENSE.txt',
  'opencc-LICENSE.txt',
  'opencc-third-party.md',
])
  copy('.data/static/engine/' + name, 'engine/' + name)
save('Heartline.html', web)
save('.nojekyll', '')
const spec = read('Chat_Dating_Simulator_Work_Spec_v1_1.md')
safe(spec)
save('Heartline-spec.md', spec)
const lab = read('docs/Model-Lab.html')
const records = JSON.parse(lab.match(/const runs=(.*)\n/)[1])
assert.equal(records.flat().length, 72)
const images = {}
for (const row of records.flat()) {
  const who = ['陳宇哲', '林子翔', '許芷晴', '沈若曦'].indexOf(row.name)
  const key = who + '-' + row.change.emotion
  images[key] ??= image('docs/evidence/frames/' + key + '.png')
}
const evidence = lab
  .replace("font-src 'self' file:", "font-src 'self' data: file:")
  .replace(
    '<title>Heartline 生成紀錄</title>',
    '<title>心動頻率｜對話與生成紀錄</title><link rel="icon" href="data:,">',
  )
  .replace('src="../public/heart.svg"', 'src="' + image('public/heart.svg') + '"')
  .replace(
    '../public/game.woff2',
    'data:font/woff2;base64,' + readFileSync('public/game.woff2').toString('base64'),
  )
  .replace(
    "el('pose').src='evidence/frames/'+who+'-'+l.emotion+'.png'",
    "el('pose').src=poses[who+'-'+l.emotion]",
  )
  .replace(
    "el('json').href='evidence/'+versions[which]+'.json'",
    "el('json').href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(item,null,2));el('json').download=versions[which]+'-'+who+'-'+j+'.json'",
  )
  .replace('檢視來源 JSON', '下載當筆原始紀錄')
  .replace('const runs=', 'const poses=' + JSON.stringify(images) + '\nconst runs=')
  .replace(
    '</header>',
    '</header><nav style="padding:16px 0;display:flex;gap:20px;flex-wrap:wrap"><a href="index.html">開啟遊戲</a><a href="downloads.html">下載中心</a><a href="#iteration">開發與修正</a><a download href="Heartline-conversation.html">下載本頁</a></nav>',
  )
  .replace(
    '</main><script>',
    `<section id="iteration"><h2>開發與修正紀錄</h2>
 <p>這裡記錄的是遊戲設計與模型實驗。上方 72 筆都使用虛構的測試玩家，沒有收錄其他玩家的私訊或錄影。</p>
 <details open><summary>一　為什麼要同時看文字和動作？</summary>
 <p>設計需求是四位角色各有十種情緒。同樣是害羞，宇哲摸後頸，芷晴掩嘴。先以圖片生成工具確定輪廓和配色，再將眉眼、髮型、衣袖和手勢分層繪製。用角色劇場檢查每一組動作，也在聊天裡測量實際反應。</p></details>
 <details open><summary>二　角色有沒有理解「明天」指的是誰的行程？</summary>
 <p>選取上方的記憶測試。先讓模擬玩家提到明天有面試，再讓他問「我剛剛提到明天有什麼事，你還記得嗎？」。早期模型有時把面試當成自己的事。修正後，程式會以當局玩家原話核對事件、時間及人稱，再決定採用哪句回覆。</p></details>
 <details open><summary>三　從市集聊到價格，為什麼角色忽然提到電影？</summary>
 <p>規則版原先依序從角色的興趣清單挑句子，還會在第四回合固定插入休息情境。新版先看玩家說了什麼，沿用前面確立的話題。指出「怎麼突然講到電影」和主動說「換聊電影」會走不同的對話分支。同一局也會比對說過的句子。</p>
 <p>在手機尺寸的回歸測試中，舊版連續四次回相同句子。修正後的八個回合沒有重複，玩家指出角色答非所問時，內容分維持不變。這是規則回覆的測試結果，和上方的實際模型推論分開記錄。</p></details>
 <p>生成式 AI 協作範圍包含發想與規格整理、程式、角色草圖、場景、介面、測試及文件。這份可離線回放的資料保留模型輸入、原始生成與採用結果，原始開發介面的證明由課程報告另行提供。</p></section></main><script>`,
  )
safe(evidence)
save('Heartline-conversation.html', evidence)
copy('public/heart.svg', 'assets/heart.svg')
copy('public/game.woff2', 'assets/game.woff2')
copy('public/Noto-LICENSE.txt', 'assets/Noto-LICENSE.txt')
copy('docs/art/cast.png', 'assets/cast.png')
for (const f of ['prompt.txt', 'scenes-prompt.txt', 'posts-prompt.txt']) copy('docs/art/' + f, 'assets/' + f)
copy('public/posts.png', 'assets/posts.png')
copy('public/scenes.png', 'assets/scenes.png')
for (const file of ['turn-3.png', 'turn-8.png', 'dialogue.json']) {
  copy('docs/evidence/dialogue-before/' + file, 'evidence/v2.0/before-' + file)
  copy('docs/evidence/sites-dialogue/' + file, 'evidence/v2.0/after-' + file)
}
for (const f of [
  'animation.json',
  'dialogue-after.json',
  'dialogue-before.json',
  'trace-check.txt',
  'sites-games.txt',
  'sites-dialogue.txt',
  'local-runs.json',
  'memory-http.json',
])
  copy('docs/evidence/' + f, 'evidence/v2.0/' + f)
for (const f of [
  'web-home.png',
  'web-mobile-home.png',
  'web-win-0.png',
  'web-studio.png',
  'web-chat-1.png',
]) {
  copy('docs/evidence/sites-games/' + f, 'evidence/v2.0/' + f)
}
for (const file of ['web-home.png', 'web-mobile-home.png', 'web-studio.png'])
  copy('docs/evidence/web21-games/' + file, 'evidence/v2.1/' + file)
for (const dir of ['quality', 'small', 'replay', 'pet', 'listen', 'cafe']) {
  const root = 'docs/evidence/browser-ai/' + dir + '/'
  const trace = JSON.parse(read(root + 'turns.json'))
  assert.ok(
    trace.errors.length === 0 &&
      trace.network.length === 0 &&
      trace.turns.length === (['small', 'quality', 'replay'].includes(dir) ? 8 : dir === 'pet' ? 6 : 5),
    dir,
  )
  for (const name of [
    'turns.json',
    'options.png',
    'turn-2.png',
    'turn-5.png',
    'turn-' + trace.turns.length + '.png',
  ])
    copy(root + name, 'evidence/v2.1/' + dir + '/' + name)
}
for (const [name, n] of [
  ['gemini', 8],
  ['pet', 6],
]) {
  const dir = 'docs/evidence/cloud-ai/' + name + '/'
  const record = read(dir + 'turns.json')
  const log = JSON.parse(record)
  safe(record)
  assert.equal(log.model, 'cloud')
  assert.equal(log.turns.length, n)
  assert.equal(log.errors.length, 0)
  assert.ok(log.responses.length === n && log.responses.every((x) => x === 'gemini-3.5-flash-lite'))
  assert.ok(
    log.network.every((x) => x === 'POST heartline-chat-tw-play.kting0722.chatgpt.site/heartline/game'),
  )
  assert.doesNotMatch(record, /token|credential|clientId|authorization|api_key/i)
  for (const item of ['turns.json', 'options.png', 'turn-2.png', 'turn-5.png', 'turn-' + n + '.png'])
    copy(dir + item, 'evidence/v2.2/' + name + '/' + item)
}

// Only reviewed fictional game sessions enter this document. Do not enumerate
// the QA directory: it also contains failure traces for local diagnosis.
const experiments = [
  [
    'gemini',
    '收禮人',
    '藍色圍巾是買給誰的？',
    '許芷晴',
    5,
    8,
    '玩家聊起市集，第三輪提到禮物，接著討論天氣。第五輪再問，角色仍記得妹妹和藍色圍巾。',
  ],
  [
    'pet',
    '更正名字',
    '海鹽還是海苔？',
    '沈若曦',
    5,
    6,
    '先說貓叫海鹽，第三輪更正為海苔，第四輪轉聊二手書店。第五輪再問，角色採用了更正後的名字。',
  ],
  [
    'camera',
    '傾聽練習',
    '玩家只想分享，不需要建議',
    '林子翔',
    5,
    5,
    '玩家從街拍鏡頭聊到夜市光線。當玩家說先別給建議，角色就停下技術解說。不過「專注的眼神」是模型想像的細節，玩家並沒有描述小貓的眼神。',
  ],
  [
    'glm-verified',
    'GLM 試玩',
    '同樣喜歡散步，想去哪裡？',
    '沈若曦',
    1,
    1,
    '玩家在公開版手動選擇 GLM-4.7-Flash，提到自己喜歡在海邊散步，角色也分享了自己的偏好。這是獨立試玩，沒有比較兩個模型的輸贏。',
  ],
]
const htmlText = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const switches = []
const examples = []
for (const [index, [name, title, heading, npc, which, count, description]] of experiments.entries()) {
  const dir = 'docs/evidence/cloud-ai/' + name + '/'
  const record = read(dir + 'turns.json')
  safe(record)
  const log = JSON.parse(record)
  assert.equal(log.turns.length, count)
  assert.equal(log.errors.length, 0)
  assert.ok(
    log.responses.length === count &&
      log.responses.every((x) =>
        /^(?:gemini-3\.5-flash-lite|gemini-3\.8-flash|gemini-4-hydrogen|gemini-3\.6-flash|glm-4\.7-flash)$/.test(
          x,
        ),
      ),
  )
  assert.ok(
    log.network.every((x) => x === 'POST heartline-chat-tw-play.kting0722.chatgpt.site/heartline/game'),
  )
  assert.doesNotMatch(record, /token|credential|clientId|authorization|api_key/i)
  const focus = log.turns[which - 1]
  const shot = 'turn-' + which + '.png'
  const label = 'cloud-' + name
  for (const entry of ['turns.json', 'options.png', shot])
    copy(dir + entry, 'evidence/v2.2/' + name + '/' + entry)
  const table = log.turns
    .map(
      (row, n) =>
        `<li><small>第 ${n + 1} 輪　·　${htmlText(row.source)}　·　${(row.ms / 1000).toFixed(1)} 秒</small><p><b>玩家　</b>${htmlText(row.text)}</p><p><b>${npc}　</b>${htmlText(row.reply)}</p></li>`,
    )
    .join('')
  switches.push(
    `<button type="button" aria-pressed="${index === 0}" aria-controls="${label}">${title}</button>`,
  )
  examples.push(`<article class="experiment" id="${label}" ${index ? 'hidden' : ''}><div class="content"><div>
 <span class="model">${htmlText(focus.source)}</span><h2>${heading}</h2><p>${description}</p>
 <dl class="lines"><dt>玩家的輸入</dt><dd>${htmlText(focus.text)}</dd><dt>${npc}的回覆</dt><dd>${htmlText(focus.reply)}</dd></dl>
 <p class="meta">第 ${which} 輪　·　等候 ${(focus.ms / 1000).toFixed(1)} 秒　·　這輪結束時 ${htmlText(focus.score)} 分</p>
 </div><figure><img src="${image(dir + shot)}" alt="${npc}第 ${which} 輪的真實遊戲截圖"><figcaption><a href="#" download="Heartline-${name}.png">下載完整截圖</a></figcaption></figure></div>
 <details><summary>查看這局的 ${count} 輪輸入與回覆</summary><ol>${table}</ol></details></article>`)
}
const cloudPage = read('course/cloud.html')
  .replace('__ICON__', image('public/heart.svg'))
  .replace('__SWITCH__', () => switches.join(''))
  .replace('__EXPERIMENTS__', () => examples.join(''))
  .replace(
    'const buttons=',
    "for(const link of document.querySelectorAll('figcaption a'))link.href=link.closest('figure').querySelector('img').src\nconst buttons=",
  )
safe(cloudPage)
save('Heartline-cloud.html', cloudPage)
const version = '2.2.1'
const download = read('course/downloads.html')
save('downloads.html', download)
for (const f of [
  'PORTABLE-README.md',
  'ITERATION-AND-ACCEPTANCE.md',
  'SUBMISSION-v2.0.md',
  'README.md',
  'FREE-AI.md',
]) {
  const contents = read('course/' + f)
  safe(contents)
  save(f, contents)
}
save(
  '.gitattributes',
  '*.html -text\n*.zip binary\n*.woff2 binary\n*.svg -text\n*.jpg binary\n*.png binary\n*.pdf binary\n*.mp4 binary\n',
)
const allow = new Set([
  '.ts',
  '.mjs',
  '.cjs',
  '.vue',
  '.js',
  '.css',
  '.txt',
  '.svg',
  '.png',
  '.woff2',
  '.json',
  '.sql',
  '.yaml',
  '.ps1',
  '.cmd',
  '.md',
  '.html',
])
function source(file) {
  const target = 'source/' + file
  if (!/\.(png|woff2)$/.test(file)) safe(read(file))
  copy(file, target)
}
function tree(dir) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const file = dir + '/' + f.name
    if (f.isDirectory() && !f.name.startsWith('.')) tree(file)
    if (f.isFile() && allow.has(f.name.slice(f.name.lastIndexOf('.')))) source(file)
  }
}
for (const dir of ['app', 'server', 'shared', 'public', 'tests', 'scripts', 'offline', 'course']) tree(dir)
for (const f of [
  '.env.example',
  '.gitignore',
  '.prettierrc.json',
  'app.vue',
  'eslint.config.mjs',
  'nuxt.config.ts',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.json',
  'Start-Demo.cmd',
  'Start-Heartline.cmd',
  'Stop-Heartline.cmd',
])
  source(f)
console.log('Version', version, basename(root), url, repo)
