// Produce a single game file for an HTTPS hosting origin. The stricter
// release/Heartline-Offline.html keeps connect-src 'none' for air-gapped use.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const origin = readFileSync('release/Heartline-Offline.html', 'utf8')
assert.ok(origin.includes("connect-src 'none'"))
const web = origin
  .replace('攻略傳 · 離線版</title>', '攻略傳 · 網頁版</title>')
  .replace("script-src 'unsafe-inline';", "script-src 'self' 'unsafe-inline';")
  .replace('img-src data:;', "img-src 'self' data:;")
  .replace("connect-src 'none';", "connect-src 'self'; frame-src 'self';")
assert.ok(web.includes('網頁版</title>'))
assert.doesNotMatch(web, /GROQ_API_KEY|LOCAL_AI_TOKEN|<script[^>]+src=|127\.0\.0\.1:8184|第一任務：messages/)
mkdirSync('.data/static', { recursive: true })
writeFileSync('.data/static/index.html', web)
console.log(Buffer.byteLength(web), 'bytes ready')
