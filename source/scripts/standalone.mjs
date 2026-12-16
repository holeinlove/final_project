// Build exactly one double-clickable, network-independent practice game.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { build, normalizePath } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const webBuild = process.argv.includes('--web')
const localOnly = {
  name: 'practice-only',
  enforce: 'pre',
  resolveId(source, importer) {
    if (webBuild && importer && (source === './app/connection' || source === '../connection'))
      return normalizePath(resolve('offline/engine.ts'))
    if (importer && (source === './app/http' || source === '../http'))
      return normalizePath(resolve(webBuild ? 'offline/web.ts' : 'offline/transport.ts'))
  },
}
const compiled = await build({
  configFile: false,
  plugins: [localOnly, vue(), tailwindcss()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production'), __VUE_PROD_DEVTOOLS__: false },
  build: {
    write: false,
    copyPublicDir: false,
    cssCodeSplit: false,
    sourcemap: false,
    target: 'es2020',
    minify: 'esbuild',
    lib: { entry: resolve('offline/main.mjs'), name: 'HeartlinePractice', formats: ['iife'] },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  logLevel: 'warn',
})
const parts = (Array.isArray(compiled) ? compiled : [compiled]).flatMap((x) => x.output)
const js = parts
  .filter((x) => x.type === 'chunk')
  .map((x) => x.code)
  .join('\n')
const style = parts
  .filter((x) => x.type === 'asset' && x.fileName.endsWith('.css'))
  .map((x) => x.source)
  .join('\n')
if (
  !js ||
  !style ||
  /GROQ_API_KEY|LOCAL_AI_TOKEN|\/api\/game|\/api\/status|api\.groq\.com|第一任務：messages/.test(js)
)
  throw Error('Offline transport isolation failed')
const uri = (file, type) => 'data:' + type + ';base64,' + readFileSync('public/' + file).toString('base64')
const logo = uri('heart.svg', 'image/svg+xml')
const css = style
  .replaceAll('/game.woff2', uri('game.woff2', 'font/woff2'))
  .replaceAll('/scenes.png', uri('scenes.png', 'image/png'))
  .replaceAll('/posts.png', uri('posts.png', 'image/png'))
const source = js.replaceAll('/heart.svg', logo).replace(/<\/script/gi, '<\\/script')
const licences = [
  'public/Noto-LICENSE.txt',
  'node_modules/@fontsource-variable/nunito/LICENSE',
  'node_modules/vue/LICENSE',
  'node_modules/lucide-vue-next/LICENSE',
  'node_modules/zod/LICENSE',
]
  .map((f) => f + '\n' + readFileSync(f, 'utf8'))
  .join('\n\n')
  .replaceAll('--', '—')
const html = `<!doctype html><html lang="zh-Hant-TW"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="theme-color" content="#fff9f2">
<title>心動頻率｜線上聊天模擬攻略傳 · 離線版</title>
<link rel="icon" type="image/svg+xml" href="${logo}">
<style>${css}</style></head><body>
<div id="__nuxt"></div><noscript>請在支援 JavaScript 的瀏覽器開啟此檔案。</noscript>
<script>${source}</script>
<!-- Third-party notices
${licences}
-->
</body></html>`
mkdirSync(webBuild ? '.data' : 'release', { recursive: true })
writeFileSync(webBuild ? '.data/game-base.html' : 'release/Heartline-Offline.html', html)
console.log(
  'Self-contained game',
  Buffer.byteLength(html),
  'bytes, SHA256',
  createHash('sha256').update(html).digest('hex'),
)
