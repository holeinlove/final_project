import { writeFileSync } from 'node:fs'
import { respond } from '../server/lib/turn'
import { initial } from '../server/lib/rules'
import { paths, person } from '../tests/paths'
import { report } from '../server/lib/rules'
const bundle = []
for (const [n, lines] of paths.entries()) {
  let s = initial(n, person, 'live', { seconds: 0, force: false }, 'test', 133755)
  const trace: object[] = []
  for (const text of lines) {
    try {
      s = await respond(s, text, 2200, (r) => trace.push(r))
    } catch (e) {
      console.error((e as Error).message)
      break
    }
    if (s.finish) break
  }
  const logs = s.logs.map((l) => l.messages.join(' '))
  const repeats = logs.length - new Set(logs).size
  console.log('NPC', n + 1, 'result', s.finish, s.score, 'duplicates', repeats, 'turns', logs.length)
  bundle.push({ n, trace, report: report(s, 0), repeats })
  writeFileSync(
    'docs/evidence/' + (process.argv[2] || 'dialog-check') + '.json',
    JSON.stringify(bundle, null, 2),
  )
}
