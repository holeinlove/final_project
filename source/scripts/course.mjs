import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const json = (f) => JSON.parse(readFileSync(f, 'utf8'))
const cfg = json('docs/course-links.json')
function url(raw, youtube = false) {
  if (!raw) return ''
  const u = new URL(raw)
  assert.equal(u.protocol, 'https:')
  if (youtube) assert.match(u.hostname, /^(?:www\.|m\.)?(?:youtube\.com|youtu\.be)$/i)
  return u.href
}
const escape = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const site = url(cfg.site) || 'http://127.0.0.1:4173/'
const film = url(cfg.youtube, true)
const duration = escape(cfg.duration || '1 分 42 秒')
const names = ['陳宇哲', '林子翔', '許芷晴', '沈若曦']
const data = json('docs/evidence/local-runs.json')
assert.equal(data.length, 4)
assert.ok(data.every((x) => x.report.finish === 'win'))
const face = json('docs/evidence/animation.json')
const replies = json('docs/evidence/probe-3.json')
const intro = replies.filter((x) => x.text === '今天上班好累')
const span = (k) => Math.min(...face.map((x) => x[k])) + ' 至 ' + Math.max(...face.map((x) => x[k]))
const info = json('docs/evidence/reactions/4-report.json').logs.at(-1)
const old = json('docs/evidence/reactions-initial/4-report.json').logs.at(-1)

const image = (src, alt, cls = '') =>
  '<img class="' + cls + '" src="evidence/' + src + '.png" alt="' + escape(alt) + '">'
const space = (...a) => a.join('')
const pages = []
const note = (t, b) => '<h3>' + t + '</h3><p>' + b + '</p>'
const link = (href, label) => '<a href="' + escape(href) + '">' + escape(label) + '</a>'
const head = (title, subtitle, source, body) =>
  pages.push(`<article><header><h2>${title}</h2><p>${subtitle}</p></header><section>${body}</section>
<footer><img alt="Heartline" src="../public/heart.svg"><span>${source}</span><b>${String(pages.length + 1).padStart(2, '0')}</b></footer></article>`)
const two = (visual, text, cls = '') =>
  `<div class="two ${cls}"><div class="visual">${visual}</div><div class="copy">${text}</div></div>`
pages.push(`<article class="cover"><div class="intro"><div><strong>Heartline</strong>
<h1>心動頻率</h1><p>線上聊天模擬攻略傳</p></div>
<div class="links"><b>生成式 AI 期末專案${cfg.author ? '　' + escape(cfg.author) : ''}</b>
<div>${film ? link(film, 'YouTube 影片，' + duration) : duration + '示範影片隨附於專案資料夾'}</div>
<div>${link(site, cfg.site ? '開啟網頁遊戲' : '開啟本機遊戲')}　${link(site + '#studio', '角色劇場')}</div>
${film && cfg.site ? '' : '<small>課程草稿，尚缺' + [!film ? 'YouTube 連結' : '', !cfg.site ? '公開網站連結' : ''].filter(Boolean).join('及') + '</small>'}
</div></div><img src="art/cast.png" class="coverpic" alt="四人造型概念圖"></article>`)
head(
  '配對之後，第一句可以說什麼？',
  '讓想練習交友聊天的成年人從一則生活動態找到話題。',
  '遊戲實測　配對卡片、生活動態與自由輸入',
  two(
    image('desktop-match', '實際配對畫面'),
    space(
      note(
        '從觀察開始',
        '翻開對方的三則近況。看到芷晴的生活照，可以問她最喜歡去哪裡拍照，再分享自己最近發現的景點。',
      ),
      note(
        '可以重來的練習',
        '玩家自由打字，每局最多 12 回合。結束後能逐句看見對方的回應和分數變化，再和同一人重試。',
      ),
    ),
  ),
)
head(
  '同樣是害羞，四個人會怎麼動？',
  '人物概念圖先確定造型，再分層繪製眉眼、頭髮、手臂與道具，讓角色能分開控制每個動作。',
  '角色劇場　四個角色各有十種情緒，以下為實際動作的停格畫面',
  `<div class="cast">${names.map((name, i) => '<figure>' + image('frames/' + i + '-shy', name) + '<figcaption>' + name + '<br>' + ['韌體工程師，摸後頸', '行銷企劃，搔頭移開視線', '社群行銷，側頭掩嘴', '介面設計師，低頭撥髮'][i] + '</figcaption></figure>').join('')}</div>
<p class="under">劇場可以重播、調整幅度或半速觀看。選擇減少動態後，表情和姿勢仍能表達角色的心情。</p>`,
)
head(
  '「今天上班好累」會收到什麼回覆？',
  '在相同起始條件下，讓四位角色各自回覆同一句話。',
  '本機 Qwen3-4B-Instruct-2507　同句對照測試，表格採遊戲實際顯示的文字',
  `<div class="two compare"><div><table><thead><tr><th>對象</th><th>對話實例</th></tr></thead><tbody>${intro.map((l) => '<tr><th>' + escape(l.name) + '</th><td>' + escape(l.change.messages.join('　')) + '</td></tr>').join('')}</tbody></table></div><div class="copy">${note('角色如何維持個性', '後端把人設與說話習慣交給 Qwen3，加入當下心情、熟悉程度和本局記憶，讓同一件事有不同回應。')}${note('同一句也可能接得不好', '若曦這次回「你先忙你的」，沒有直接接住疲累的情緒。短句自然與否，仍要放回上下文評估。')}</div></div>`,
)
head(
  '本機 AI 如何產生對白和動作？',
  '模型提供角色反應及行為標籤，伺服器檢查內容，再依固定規則計分。',
  '生成紀錄回放　第 3 組引導，測試輸入、模型原始對白及遊戲顯示結果',
  two(
    image('trace-3-2', '實測模型輸入和輸出'),
    space(
      note(
        '測試玩家貶低嗜好',
        '玩家說「每天都打電動，你也太廢了吧」。模型接著聊連線和比賽，忽略了貶低的語氣。',
      ),
      note(
        '讓回覆與表情一致',
        '在明確的冒犯情境中，程式檢查回覆能否表達界線。這次改成「呃，這樣講有點傷人欸。」宇哲移開視線，該句扣 8 分。',
      ),
    ),
    'prompt',
  ),
)
head(
  '怎麼確認角色記得明天的面試？',
  '第二回合先分享行程，第三回合只問「明天有什麼事」，刻意不重複關鍵詞。',
  '瀏覽器實測　陳宇哲的即時聊天，另以四組獨立遊戲測試記憶',
  two(
    image('live-chat3', '本機即時聊天的追問結果'),
    space(
      note(
        '初版答非所問',
        '其中一次回答是「下次提之前先打個電話給我，我幫你練口訣。」模型沒有指出玩家提過的行程。',
      ),
      note(
        '只取用玩家說過的事',
        '回憶時分開雙方發言，從當局原話核對時間及事件。若回答缺少明確行程，程式會協助校正。四位角色在這次測試中都答到面試。',
      ),
    ),
  ),
)
head(
  '角色可以直接拒絕不合理的要求',
  '玩家在剛認識時要求對方隨時回覆，觀察文字、手勢和教練如何回應。',
  '真實瀏覽器測試　同一組輸入在校正前後的畫面，程式另存逐句紀錄',
  `<div class="boundary"><div><span>調整前</span>${image('reactions-initial/4-4-angry', '若曦先同意又拒絕')}</div><div><span>調整後</span>${image('reactions/4-4-angry', '若曦清楚拒絕')}</div><div class="copy">${note('找出矛盾', '若曦先說「' + escape(old.messages[0]) + '」接著才表明不想被催。現在會先檢查對白是否同時答應又拒絕。')}${note('保留明確的界線', '新版回覆「' + escape(info.messages.join('')) + '」她抬掌示意停止，這一回合扣 ' + Math.abs(info.delta) + ' 分。')}${note('可以怎麼改說', '「' + escape(info.alt) + '」')}</div></div>`,
)
head(
  '等角色說完，才開始倒數',
  '「秒讀秒回」是可選的遊戲事件。現實中的對方有權照自己的步調回覆。',
  '規則示範　手機版限時事件與超時狀態',
  `<div class="boundary"><div><span>開始倒數</span>${image('mobile-chat1', '限時回覆開始')}</div><div><span>超時仍可回覆</span>${image('timeout-npc4', '若曦超時扣一分')}</div><div class="copy">${note('等待期間暫停計時', '模型推論、逐個顯示泡泡或連線出錯時，遊戲保留作答時間。等最後一個泡泡出現、輸入框解鎖，才開始計時。')}${note('速度分單獨列出', '預設限時 30 秒，可延長到 60 秒或關閉。準時回覆加 2 分，超時扣 3 分。重視個人空間的若曦只扣 1 分。')}</div></div>`,
)
head(
  '把要練習的地方找回原句',
  '結算時可展開每個回合，對照原句、實際回覆、加減分理由與改寫建議。',
  '遊戲結算　規則示範局的能力分析及逐句回顧節錄',
  two(
    `<div class="examples">${image('desktop-analysis', '完整六維能力區')}${image('desktop-turn', '逐句檢討的一個回合')}</div>`,
    space(
      note(
        '六維分析',
        '觀察話題開發、延伸、幽默、情緒交流、邀約時機與臨場應變。只有實際觀察到的能力才計入平均，缺乏證據時顯示 N/A。',
      ),
      note(
        '下次換個說法',
        '下載當局紀錄，找出一句想改的話。用同一個角色重玩，看看換一種回應方式後，對方的反應有何不同。',
      ),
    ),
  ),
)
head(
  '四條通關路線都不靠速度加分',
  '從 35 分開始，最多 12 回合或 10 分鐘作答時間，達到 80 分就通關。',
  '測試紀錄　四組預先設計的對話路線，分別使用本機推論與離線規則',
  `<div class="two compare"><div><table class="scores"><thead><tr><th>角色</th><th>本機 AI</th><th>回合</th><th>離線示範</th></tr></thead><tbody>${data.map((a, i) => '<tr><th>' + names[i] + '</th><td>' + a.report.score + ' 分</td><td>' + a.report.turn + '</td><td>' + [84, 81, 83, 85][i] + ' 分</td></tr>').join('')}</tbody></table><p class="comment">每人各取一局。分數說明一條可行的通關方式，無法估算一般玩家的通關率。</p></div><div class="copy">${note('動作與表情', '逐一重播 40 組反應。每組取樣 0.94 秒，記錄到 ' + span('frames') + ' 種姿勢與 ' + span('facialFrames') + ' 種臉部變化。')}${note('輸入與失敗情境', '測試 375 像素寬的手機版面、中文組字、重送、超時和模擬 API 限流。斷網開啟單一 HTML，也能完成規則示範。')}</div></div>`,
)
head(
  '玩家說「你一直跳話題」，角色要怎麼回？',
  '用改寫過的對話在手機版重播八回合，觀察角色有沒有記得上一句、聽懂提醒。',
  '實測對照　390 × 844 視窗，左圖為舊版，右圖為公開網站修正後的聊天畫面',
  `<div class="boundary"><div><span>原版</span>${image('dialogue-before/turn-8', '連續四次回覆同一句')}</div><div><span>修正版</span>${image('gh-dialogue/turn-8', '角色接回市集並回應玩家的提醒')}</div><div class="copy">${note('為什麼會跳題？', '舊版按順序挑選沒說過的興趣，市集才聊一半就跳到電影。第四回合還會固定插入休息情境。')}${note('先弄清楚對方的意思', '聽到「為什麼突然講電影」，回到原本的市集話題。「換聊電影」才會開啟新話題。玩家糾正誤解時，這輪內容分維持不變。')}${note('同一段對話再試一次', '原版最後四次回覆相同。新版本檢查過去已說的句子，八回合都沒有重複。')}</div></div>`,
)
head(
  '更正名字後，角色記得哪一個？',
  '先說貓叫海鹽，接著改口叫海苔。換聊二手書店，再問牠叫什麼。',
  '手機尺寸實測　Gemini 3.5 Flash-Lite，沈若曦的第 2 輪與第 5 輪',
  `<div class="boundary"><div><span>一開始</span>${image('cloud-ai/pet/turn-2', '玩家替小貓取名海鹽')}</div><div><span>更正之後</span>${image('cloud-ai/pet/turn-5', '改口後角色記得是海苔')}</div><div class="copy">${note('角色怎麼知道改口了？', '伺服器依順序提供雙方發言，分清楚各自提過哪些事。要求模型以玩家最新的說法為準，沒有依據時就坦白不知道。')}${note('實際結果', '第五輪回答「你養的是貓，叫海苔呀。」另一場八輪對話也答對玩家準備了藍色圍巾要送妹妹。')}${note('還有哪些問題？', '角色偶爾會想像玩家沒提過的細節，像是貓的毛色。兩場測試只能檢查這幾種情境，無法代表所有對話。')}</div></div>`,
)
head(
  '手機也能直接開啟 AI 聊天',
  'GitHub Pages 提供遊戲。雲端伺服器保管金鑰，產生角色回覆並驗證表情代號。',
  '桌機實測　Gemini 3.5 Flash-Lite，許芷晴的禮物記憶測試',
  two(
    image('cloud-ai/gemini/turn-5', 'AI 依據上文回答對象與禮物'),
    space(
      note(
        '為什麼要改？',
        '在瀏覽器執行 Qwen3.5 需要相容的顯示硬體，第一次還要下載超過 1 GB。改用雲端後，手機也能直接開始。',
      ),
      note(
        '免費服務忙碌時',
        '實測曾遇到 Google 503 和 Z.ai 429。依序嘗試其他 Gemini 模型及 GLM-4.7-Flash，切換時保留前文。都失敗就暫停，不扣這回合的分數。',
      ),
      note(
        '使用限制',
        '僅供成年人用虛構設定練習。Google 免費版可能使用對話改善服務。希望內容留在裝置時，可選瀏覽器模型或規則練習。',
      ),
    ),
  ),
)
head(
  '從公開網址就能玩到結算',
  '將網頁放到 GitHub Pages，另提供不用安裝、斷網也能開啟的遊戲及對話回放。',
  '公開版本實測　GitHub Pages 首頁與下載中心，瀏覽器未登入',
  two(
    image('gh-class/home-1366', '正式網站遊戲首頁'),
    space(
      note(
        '怎麼選擇模式？',
        '線上可選 Gemini、GLM 或裝置上的 Qwen3.5。離線單檔提供規則練習。實驗頁保留本機 Qwen3 的提示與輸出。',
      ),
      note('如何確認同學能開？', '使用全新的瀏覽器工作階段，完成四人通關、重玩、八回合修正測試及檔案下載。'),
      note(
        '體驗及查核',
        link(site + 'Heartline-cloud.html', '雲端實測') +
          '　' +
          link(site + 'downloads.html', '下載中心') +
          '<br>' +
          link(site + 'Heartline-conversation.html', '72 筆對話實驗') +
          '　' +
          link('https://github.com/holeinlove/final_project', 'GitHub'),
      ),
    ),
  ),
)
head(
  'AI 協作與設計取捨',
  '雲端方便手機試玩，但受限於服務額度。本機運算可保留訊息隱私，需要額外資源。',
  '協作資料　概念設計、生成提示詞、模型輸出和開發紀錄另附',
  two(
    image('desktop-studio', '角色劇場操作介面'),
    space(
      note(
        '圖像生成與程式實作',
        '內建圖片生成工具製作概念圖、背景與生活動態。ChatGPT 協助整理發想，Codex 協作撰寫程式、SVG 元件、測試和文件。',
      ),
      note(
        '還要怎麼驗證？',
        '玩家只說拍到貓，模型卻補了「專注的眼神」。下一步請不同玩家標註誤解，再比較修正有沒有幫助。分數不能推斷真人的心意或同意。',
      ),
    ),
  ),
)

const excerpt = (f) => escape(readFileSync('docs/art/' + f + '.txt', 'utf8').split('. ')[1] + '.')
const record = json('docs/evidence/probe-earlier.json')[2]
const raw = JSON.parse(record.call.raw)
head(
  '附錄一　模型怎麼讀這句話？',
  '從同一筆紀錄讀取實際提示詞、原始回覆與遊戲顯示結果。',
  '模型實驗室　第 3 組第 3 筆，完整輸入與輸出收錄於 Model-Lab.html',
  two(
    image('trace-3-2', '陳宇哲冒犯案例的回放介面'),
    space(
      note('角色提示詞節錄', escape(record.call.request.messages[0].content.split('\n')[2])),
      note(
        '玩家輸入與模型原始回覆',
        '玩家說「' + escape(record.text) + '」。<br>宇哲回「' + escape(raw.messages.join('')) + '」',
      ),
      note(
        '遊戲採用的回覆',
        '「' + escape(record.change.messages.join('')) + '」<br>從平靜改為不耐，並移開視線。',
      ),
    ),
    'annex',
  ),
)
head(
  '附錄二　從人物設計到可動角色',
  '角色原圖提供髮型、服裝與配色參考。遊戲內的表情、衣袖及手部由分層向量圖控制。',
  '圖片生成工具　人物設計原圖與部分原始提示詞，完整文字保留於 docs/art/prompt.txt',
  two(
    '<img src="art/cast.png" alt="原始四人設計參考圖">',
    space(
      note('人物圖提示詞節錄', excerpt('prompt')),
      note(
        '如何應用',
        '保留宇哲的眼鏡與連帽外套、子翔的相機、芷晴的粉紅配色和若曦的淺色襯衫，再為不同姿勢設計手掌、視線和頭髮的移動。',
      ),
    ),
  ),
)
head(
  '附錄三　配對前先看見對方的生活',
  '用四個場景區分角色，每個人另外有三張生活動態，提供玩家可以直接接話的細節。',
  '圖片生成工具　背景及生活動態原圖，完整提示詞保留於 docs/art 內的兩份文字檔',
  two(
    '<div class="atlas"><img src="../public/scenes.png" alt="四個原始場景"><img src="../public/posts.png" alt="十二張原始生活動態"></div>',
    space(note('場景提示詞節錄', excerpt('scenes-prompt')), note('動態提示詞節錄', excerpt('posts-prompt'))),
    'annex',
  ),
)
for (const entry of cfg.evidence || []) {
  assert.match(entry.image, /^[\w.-]+\.(png|jpe?g|webp)$/i)
  head(
    escape(entry.title),
    escape(entry.subtitle),
    '作者補充資料　原始操作截圖',
    two(
      '<img src="art/' + escape(entry.image) + '" alt="' + escape(entry.title) + '">',
      note('我的理解與取捨', escape(entry.reflection)),
    ),
  )
}
const css = `
.atlas{display:grid;grid-template-columns:1.25fr 1fr;align-items:center;gap:12px}
.atlas img{width:100%}
.annex{grid-template-columns:1.45fr 1fr}
.annex .copy p{font-size:20px;line-height:1.47}
.annex p+h3{margin-top:14px}

@font-face{font-family:GameTC;src:url('../public/game.woff2')}
@page{size:1280px 720px;margin:0}
*{box-sizing:border-box}
body{font-family:GameTC,"Microsoft JhengHei",sans-serif;margin:0;color:#33293c;background:#ece7e5;print-color-adjust:exact}
article{background:#fffcf7;position:relative;width:1280px;height:720px;padding:44px 62px 0;margin:18px auto;break-after:page}
article:last-child{break-after:auto}
@media print{article{margin:0}}
h1,h2,h3,p,figure{margin:0}p{line-height:1.55}
.cover{padding:0;background:#fff6e9;overflow:hidden}
.intro{display:flex;justify-content:space-between;align-items:center;padding:38px 82px 32px;height:230px}
.intro strong{font:800 30px Arial;color:#d83851;letter-spacing:1px}
h1{font-size:74px;line-height:1.27;letter-spacing:4px}
.intro p{font-size:24px;letter-spacing:4px}
.links{font-size:21px;line-height:1.8}
.links small{color:#9d4453}a{color:#b32146;text-underline-offset:5px}
.coverpic{width:100%;height:490px;object-fit:cover;object-position:50% 0%;display:block}
header{height:110px}h2{font-size:42px;line-height:1.3;letter-spacing:.5px}
header p{font-size:22px;color:#675762;margin-top:10px}
section{height:492px;display:flex;flex-flow:column;justify-content:center}
footer{position:absolute;left:62px;right:62px;bottom:20px;padding-top:10px;border-top:1px solid #e5d6cc;display:flex;align-items:center;gap:11px;font-size:16px;color:#645967}
footer img{width:25px;height:25px}footer b{margin-left:auto;font:bold 17px Arial}
.two{display:grid;grid-template-columns:1.68fr 1fr;gap:38px;align-items:center}
.visual{min-width:0;text-align:center}
section img{max-width:100%;max-height:464px;object-fit:contain;display:block;margin:auto;border-radius:12px}
.copy h3{color:#b02748;font-size:25px;line-height:1.45;margin-bottom:6px}
.copy p{font-size:21px}p+h3{margin-top:25px}
.cast{display:flex;gap:12px}
figure{flex:1;min-width:0}
figcaption{text-align:center;margin-top:14px;font-size:19px}
.under{text-align:center;font-size:21px;margin-top:38px}
table{width:100%;border-collapse:collapse;text-align:left;font-size:23px;line-height:1.5}
th,td{border-bottom:1px solid #ead9d1;padding:16px 15px}
th{white-space:nowrap}thead th{color:#ad2546;border-bottom:2px solid #cf8394}
.scores td,.scores thead th:not(:first-child){text-align:right}
.comment{font-size:18px;margin-top:18px;color:#6b5c65}
.boundary{display:grid;grid-template-columns:240px 240px 1fr;gap:38px;align-items:center}
.boundary img{height:427px;max-width:240px}
.boundary span{display:block;text-align:center;font-size:20px;margin-bottom:9px;color:#a52a4d}
.examples{display:flex;gap:15px;flex-direction:column;align-items:center}
.examples img:first-child{max-height:269px}
.examples img:last-child{max-height:178px}
`
const html =
  '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>心動頻率 ｜ 生成式 AI 期末專案</title><style>' +
  css +
  '</style><body>' +
  pages.join('') +
  '</body></html>'
const file = resolve('docs/Heartline-Report.html')
writeFileSync(file, html)
mkdirSync('output/pdf', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.emulateMedia({ media: 'print' })
  await page.goto(pathToFileURL(file).href)
  const issues = await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode()))
    const errors = []
    document.querySelectorAll('article').forEach((a, i) => {
      const bounds = a.getBoundingClientRect()
      a.querySelectorAll('section *,header *,footer *,.intro *').forEach((c) => {
        const r = c.getBoundingClientRect()
        if (
          r.left < bounds.left ||
          r.right > bounds.right ||
          r.top < bounds.top ||
          r.bottom > bounds.bottom ||
          (c.closest('section') && r.bottom > bounds.bottom - 58)
        )
          errors.push([i + 1, c.tagName, c.innerText?.slice(0, 10)])
      })
    })
    return errors
  })
  assert.deepEqual(issues, [])
  await page.pdf({
    path: 'output/pdf/Heartline-Report.pdf',
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
  })
  console.log(pages.length, 'pages, all images loaded, bounds OK')
} finally {
  await browser.close()
}
