import { writeFileSync } from 'node:fs'
import { initial } from '../server/lib/rules'
import { respond } from '../server/lib/turn'
import { person } from '../tests/paths'
import assert from 'node:assert/strict'
const output = []
for (let i = 0; i < 4; i++) {
  const calls: object[] = []
  let s = initial(i, person, 'live', { seconds: 0, force: false }, 'memory', 365)
  for (const question of [
    '嗨，你平常下班怎麼放鬆？',
    '對了，我明天有面試，有點緊張。',
    '我剛才提到明天有什麼事，你還記得嗎？',
  ]) {
    s = await respond(s, question, 1450, (r) => calls.push(r))
  }
  console.log(i + 1, s.logs.at(-1)?.messages.join(' '))
  output.push({ n: i, calls, logs: s.logs })
  writeFileSync('docs/evidence/memory-check.json', JSON.stringify(output, null, 2))
}
assert.ok(output.every((r) => r.logs[2].messages.join('').includes('面試')))
