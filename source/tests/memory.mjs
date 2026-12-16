import { person } from './paths.ts'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const host = process.env.GAME_ORIGIN || 'http://127.0.0.1:4197'
const setup = await (await fetch(host + '/api/status')).json()
assert.equal(setup.provider, 'local', 'Only exercise local inference during regression tests')
const out = []
const api = async (payload) => {
  const r = await fetch(host + '/api/game', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const a = await r.json()
  if (r.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 1000 * (1 + a.retry)))
    return api(payload)
  }
  if (!r.ok) throw Error(a.error || String(r.status))
  return a
}
const path = ['今天上班好累', '對了，我明天有面試，有點緊張。', '我剛才提到明天有什麼事，你還記得嗎？']
for (const n of [0, 1, 2, 3]) {
  let s = await api({ op: 'start', n, mode: 'live', player: person, options: { seconds: 0, force: false } })
  for (const text of path) {
    const params = {
      op: 'turn',
      turn: s.turn + 1,
      token: s.token,
      elapsed: 15000,
      text,
      id: crypto.randomUUID(),
    }
    try {
      s = await api(params)
    } catch (e) {
      console.warn('Retrying', e.message)
      s = await api(params)
    }
    console.log(n, s.turn, s.score, s.reply.emotion, s.reply.messages.join(' / '))
    if (s.finish) break
  }
  const report = await api({ op: 'end', token: s.token, elapsed: 0 })
  console.log('FINAL', n, report.finish, report.score)
  out.push({ n, report })
  writeFileSync('docs/evidence/memory-http.json', JSON.stringify(out, null, 2))
}
assert.equal(out.filter((t) => t.report.logs[2].messages.join('').includes('面試')).length, 4)
