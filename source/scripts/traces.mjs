import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const read = (f) => JSON.parse(readFileSync('docs/evidence/' + f + '.json', 'utf8'))
const names = ['陳宇哲', '林子翔', '許芷晴', '沈若曦']
const memories = (key) =>
  read(key).flatMap(({ n, calls, logs }) =>
    calls.map((call, j) => ({ name: names[n], text: logs[j].text, call, change: logs[j] })),
  )
const runs = [
  read('probe-1'),
  read('probe-2'),
  read('probe-earlier'),
  memories('memory-earlier'),
  read('probe-3'),
  memories('memory-check'),
]
for (const items of runs) {
  assert.equal(items.length, 12)
  for (const row of items) {
    assert.ok(row.call.request.messages[0].content && row.call.raw && row.change)
    assert.ok(JSON.parse(row.call.raw).messages.length)
  }
}
const data = JSON.stringify(runs).replaceAll('<', '\\u003c')
assert.doesNotMatch(data, /Bearer [A-Za-z0-9]|gsk_[A-Za-z0-9]|LOCAL_AI_TOKEN|authorization":/i)
const html = `<!doctype html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: file:; font-src 'self' file:; connect-src 'none'">
<title>Heartline 生成紀錄</title>
<style>
@font-face{font-family:tc;src:url('../public/game.woff2')}
*{box-sizing:border-box}body{margin:0;background:#fffcf6;color:#30283e;font-family:tc,'Microsoft JhengHei',system-ui,sans-serif;font-size:17px}
main{max-width:1220px;margin:auto;padding:30px 32px 80px}header{display:flex;align-items:center;justify-content:space-between;gap:15px;border-bottom:1px solid #dacfc9;padding-bottom:16px}
header strong{font-weight:900;display:flex;gap:10px;align-items:center;font-size:24px}header img{width:33px}header aside{font-weight:700;font-size:14px;color:#785858}
h1{font-size:32px;margin:28px 0 6px;line-height:1.3}h2{font-size:17px;color:#883d4d}p{line-height:1.55;margin:6px 0 14px}em,small{font-size:15px;color:#685c64;font-style:normal}
.filters,.evidence,.cols{display:grid;gap:24px}.filters{grid-template-columns:1fr 1fr 1.5fr;margin:20px 0 26px}label{font-size:14px;color:#645565;font-weight:700}select{appearance:auto;display:block;font:inherit;font-size:16px;width:100%;margin:6px 0 0;padding:11px;border-radius:10px;border:1px solid #d6c7c1;background:white;color:#30283e}
.evidence{grid-template-columns:260px minmax(0,1fr);gap:30px}figure{margin:0}figure img{width:100%;border-radius:20px;display:block}figcaption{text-align:center;margin-top:10px;font-size:15px}
blockquote{font-size:23px;line-height:1.5;margin:0 0 12px;font-weight:800}
.cols{grid-template-columns:1fr 1fr;border-block:1px solid #e0d6cf;margin:12px 0;padding-bottom:14px}.cols>div+div{padding-left:24px;border-left:1px solid #e0d6cf}.cols small{font-size:14px}
.reply{white-space:pre-line;line-height:1.55;font-size:18px;min-height:60px}.meta{color:#805945;font-size:14px}.lead{font-size:15px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0 0;background:#f3eee9;border-radius:10px;padding:13px;font:15px/1.6 'Cascadia Mono','Microsoft JhengHei',monospace}
details{margin:12px 0;padding:10px 0;border-top:1px solid #dacfc9}summary{cursor:pointer;font-weight:bold}a{color:#a03149}#reason{font-size:16px}#question{margin:5px 0}#model{font-size:14px;font-weight:700;letter-spacing:.02em;color:#8d3750}
@media(max-width:740px){main{padding:18px 18px 40px}.filters{grid-template-columns:1fr 1fr;gap:10px}.filters label:last-child{grid-column:span 2}.cols,.evidence{display:block}.cols>div+div{padding:0;border:0}header strong{font-size:17px}header aside{font-size:11px}h1{font-size:26px}figure{width:166px;margin:8px auto 20px}blockquote{font-size:20px}}
</style></head><body><main>
<header><strong><img src="../public/heart.svg" alt="">Heartline</strong><aside>專案佐證　/　測試紀錄回放</aside></header>
<h1>模型說了什麼，遊戲又採用了哪一句？</h1>
<small>此頁讀取 72 次本機推論的實測資料。切換案例可以回看結果，不會發出新請求。</small>
<div class="filters">
<label>測試版本<select id="version"><option>第一輪引導</option><option>第二輪引導</option><option>備選回覆與校正</option><option>初版記憶校驗</option><option selected>新版界線引導</option><option>新版三回合記憶測試</option></select></label>
<label>虛構角色<select id="person"><option>陳宇哲</option><option>林子翔</option><option>許芷晴</option><option>沈若曦</option></select></label>
<label>測試情境<select id="case"></select></label>
</div>
<div class="evidence"><figure><img id="pose" alt="角色劇場對應情緒"><figcaption id="figure"></figcaption></figure>
<div><div id="model"></div><blockquote id="question"></blockquote>
<div class="lead">送入模型的使用者訊息</div><pre id="input"></pre>
<div class="cols"><div><h2>模型生成的對白</h2><p class="reply" id="response"></p><small id="spare"></small></div>
<div><h2>遊戲實際採用的對白</h2><p class="reply" id="result"></p><small id="score"></small></div></div>
<p id="reason"></p></div></div>
<details id="prompt"><summary>完整系統提示詞</summary><pre id="sys"></pre></details>
<details><summary>模型原始回傳字串</summary><pre id="raw"></pre></details>
<details><summary>送出的模型參數與格式限制</summary><pre id="cfg"></pre></details>
<p class="meta">測試人物與輸入皆為虛構。圖像取自角色劇場的動作測試，文字取自該次生成紀錄。<a id="json">檢視來源 JSON</a></p>
</main><script>
const runs=${data}
const el=id=>document.getElementById(id)
const set=(id,text)=>{el(id).textContent=text}
const versions=['probe-1','probe-2','probe-earlier','memory-earlier','probe-3','memory-check']
function change(){
  const which=el('version').selectedIndex,who=el('person').selectedIndex
  const j=el('case').selectedIndex
  const item=runs[which][who*3+j], q=item.call.request, r=JSON.parse(item.call.raw), l=item.change
  const {messages,...rest}=q
  set('model',q.model+(item.ms?'　'+(item.ms/1000).toFixed(2)+' 秒':'')+'　/　'+([3,5].includes(which)?'第 '+(j+1)+' 回合':'單回合'))
  set('question',item.text)
  set('input',messages.at(-1).content)
  set('response',r.messages.join('\\n'))
  set('spare',r.spare?'備選句　'+r.spare:'模型情緒　'+r.emotion)
  set('result',l.messages.join('\\n'))
  set('score',l.tag+'　'+(l.delta>0?'+':'')+l.delta+' 分　/　'+l.emotion+'・'+l.gesture)
  set('reason',l.reason)
  set('sys',messages.find(x=>x.role==='system').content)
  set('raw',item.call.raw)
  set('cfg',JSON.stringify(rest,null,2))
  el('pose').src='evidence/frames/'+who+'-'+l.emotion+'.png'
  set('figure',item.name+'的劇場姿勢')
  el('json').href='evidence/'+versions[which]+'.json'
}
function options(){
  const prev=Math.max(0,el('case').selectedIndex)
  const labels=[3,5].includes(el('version').selectedIndex)?['開場','分享面試心情','換句話追問']:['今天上班好累','興趣與生活','關係界線']
  el('case').replaceChildren(...labels.map(s=>new Option(s)))
  el('case').selectedIndex=prev
  change()
}
el('version').onchange=options
el('person').onchange=change
el('case').onchange=change
options()
</script></body></html>`
writeFileSync('docs/Model-Lab.html', html)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1330, height: 910 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(pathToFileURL(resolve('docs/Model-Lab.html')).href)
  await p.evaluate(() => document.fonts.ready)
  for (let i = 0; i < runs.length; i++) {
    await p.selectOption('#version', { index: i })
    for (let j = 0; j < 12; j++) {
      await p.selectOption('#person', { index: Math.floor(j / 3) })
      await p.selectOption('#case', { index: j % 3 })
      await p.locator('#pose').evaluate((e) => e.decode())
      assert.equal(await p.locator('#question').textContent(), runs[i][j].text)
      assert.equal(await p.locator('#raw').textContent(), runs[i][j].call.raw)
      if (
        ([2, 4].includes(i) && [0, 2, 4, 7, 11].includes(j)) ||
        ([3, 5].includes(i) && [2, 11].includes(j)) ||
        (i === 0 && j === 2)
      ) {
        const f = 'docs/evidence/trace-' + (i + 1) + '-' + j
        await p.screenshot({ path: f + '.png' })
        if (([2, 4].includes(i) && j === 2) || ([3, 5].includes(i) && j === 11)) {
          await p.evaluate(() => document.querySelectorAll('details').forEach((e, j) => (e.open = j < 2)))
          await p.screenshot({ path: f + '-full.png', fullPage: true })
          await p.evaluate(() => document.querySelectorAll('details').forEach((e) => (e.open = false)))
        }
      }
    }
  }
  assert.deepEqual(errors, [])
  console.log('PASS 72 recorded inputs, exact raw model strings and corresponding images')
} finally {
  await browser.close()
}
