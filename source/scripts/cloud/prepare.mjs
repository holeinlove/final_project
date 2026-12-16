import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const manifest = JSON.parse(readFileSync('.openai/hosting.json', 'utf8'))
assert.ok(manifest.project_id && manifest.d1 === 'DB' && !manifest.static)
const paths = ['dist/server', 'dist/.openai', 'dist/client']
for (const dir of paths) mkdirSync(dir, { recursive: true })
copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json')
copyFileSync('worker/index.js', 'dist/server/index.js')
cpSync('client', 'dist/client', { recursive: true })
const web = readFileSync('dist/client/index.html', 'utf8')
assert.ok(web.includes('name="heartline-service"'))
assert.doesNotMatch(web, /ZAI_API_KEY|SESSION_SECRET|chat_API|generativelanguage.googleapis.com|api\.z\.ai/)
assert.equal(typeof (await import('../dist/server/index.js')).default.fetch, 'function')
writeFileSync(
  'dist/server/wrangler.json',
  JSON.stringify(
    {
      name: 'heartline',
      main: 'index.js',
      compatibility_date: '2025-12-01',
      assets: { directory: '../client', binding: 'ASSETS' },
    },
    null,
    2,
  ),
)
console.log('Validated Heartline Worker and client.')
