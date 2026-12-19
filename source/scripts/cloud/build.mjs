// Compile the same worker used by local integration tests. Never read .env,
// inject server credentials or include private evidence in the hosted bundle.
import { build } from 'vite'
import { readFileSync, copyFileSync, cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const root = resolve('.data/hosting')
const project = process.env.HEARTLINE_PROJECT_ID
assert.match(project || '', /^appgprj_[a-z0-9]+$/)
const game = readFileSync('.data/static/index.html', 'utf8')
assert.ok(game.includes('name="heartline-service"'))
assert.doesNotMatch(game, /ZAI_API_KEY|SESSION_SECRET|chat_API|generativelanguage.googleapis.com|api\.z\.ai/)
const buildResult = await build({
  configFile: false,
  publicDir: false,
  envFile: false,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    lib: { entry: resolve('server/cloud/worker.ts'), name: 'HeartlineWorker', formats: ['es'] },
    target: 'es2022',
    minify: 'esbuild',
    write: false,
    sourcemap: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const items = (Array.isArray(buildResult) ? buildResult : [buildResult]).flatMap((x) => x.output)
const js = items.find((x) => x.type === 'chunk' && x.isEntry)
assert.ok(js && js.imports.length === 0 && js.dynamicImports.length === 0)
assert.doesNotMatch(js.code, /\bprocess\.env\b|\bnode:[a-z]+|\bAIza[A-Z0-9_-]{20,}|\bAQ\.[a-z0-9._-]{25,}/i)
// Never ship an old client or a stale provider allowlist to the public host.
for (const asset of [game, js.code]) {
  const models = [...new Set(asset.match(/(?:gemini|glm)-[0-9][a-z0-9.-]*/g) || [])].sort()
  assert.deepEqual(models, ['gemini-3.5-flash-lite', 'glm-4.7-flash'])
  assert.ok(asset.includes('uncommitted'))
  assert.ok(!asset.includes('GEMINI_FALLBACK_MODELS'))
}
mkdirSync(root + '/worker', { recursive: true })
mkdirSync(root + '/.openai', { recursive: true })
mkdirSync(root + '/scripts', { recursive: true })
writeFileSync(root + '/worker/index.js', js.code)
writeFileSync(
  root + '/.openai/hosting.json',
  JSON.stringify({ project_id: project, d1: 'DB', r2: null }, null, 2) + '\n',
)
writeFileSync(
  root + '/package.json',
  JSON.stringify(
    {
      name: 'heartline-runtime',
      private: true,
      type: 'module',
      scripts: { build: 'node scripts/prepare.mjs' },
    },
    null,
    2,
  ) + '\n',
)
writeFileSync(root + '/.gitignore', 'dist/\nnode_modules/\n.env*\n')
cpSync('scripts/cloud/drizzle', root + '/drizzle', { recursive: true })
cpSync('.data/static', root + '/client', { recursive: true })
mkdirSync(root + '/dist', { recursive: true })
copyFileSync('.data/static/index.html', root + '/dist/index.html')
copyFileSync('scripts/cloud/prepare.mjs', root + '/scripts/prepare.mjs')
console.log('Worker bytes', Buffer.byteLength(js.code), 'gzipped', gzipSync(js.code).length)
