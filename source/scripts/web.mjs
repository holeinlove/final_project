// Web-specific build. The double-clickable offline release is built separately.
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { resolve } from 'node:path'
execFileSync(process.execPath, ['scripts/standalone.mjs', '--web'], { stdio: 'inherit', windowsHide: true })
const origin = readFileSync('.data/game-base.html', 'utf8')
assert.ok(origin.includes("connect-src 'none'"))
const cloud =
  process.env.HEARTLINE_CLOUD === '1' ? 'https://heartline-chat-tw-play.kting0722.chatgpt.site' : ''
const web = origin
  .replace(
    '攻略傳 · 離線版</title>',
    '攻略傳 · 網頁版</title>' + (cloud ? '<meta name="heartline-service" content="' + cloud + '">' : ''),
  )
  .replace("script-src 'unsafe-inline';", "script-src 'self' 'unsafe-inline'; worker-src 'self';")
  .replace('img-src data:;', "img-src 'self' data:;")
  .replace("connect-src 'none';", "connect-src 'self'" + (cloud ? ' ' + cloud : '') + "; frame-src 'self';")
assert.ok(web.includes('網頁版</title>'))
assert.doesNotMatch(
  web,
  /GROQ_API_KEY|ZAI_API_KEY|LOCAL_AI_TOKEN|<script[^>]+src=|127\.0\.0\.1:8184|第一任務：messages/,
)
const path = '.data/static/engine/'
mkdirSync(path, { recursive: true })
copyFileSync('offline/infer-worker.mjs', path + 'heartline-v21.js')
const lib = 'node_modules/@mlc-ai/web-llm/'
assert.equal(JSON.parse(readFileSync(lib + 'package.json', 'utf8')).version, '0.2.89')
copyFileSync(lib + 'lib/index.js', path + 'mlc-v0289.js')
copyFileSync(lib + 'LICENSE', path + 'mlc-LICENSE.txt')
copyFileSync('node_modules/opencc-js/LICENSE', path + 'opencc-LICENSE.txt')
copyFileSync('node_modules/opencc-js/THIRD_PARTY_LICENSES.md', path + 'opencc-third-party.md')
await build({
  configFile: false,
  build: {
    emptyOutDir: false,
    outDir: path,
    copyPublicDir: false,
    cssCodeSplit: false,
    sourcemap: false,
    target: 'es2020',
    minify: 'esbuild',
    lib: { entry: resolve('offline/convert.mjs'), formats: ['es'], fileName: () => 'traditional.js' },
  },
  logLevel: 'warn',
})
writeFileSync('.data/static/index.html', web)
console.log(Buffer.byteLength(web), 'bytes ready, optional WebGPU, cloud:', Boolean(cloud))
