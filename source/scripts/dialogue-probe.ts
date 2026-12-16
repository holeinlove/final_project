import { begin } from '../tests/paths'
import { simulate } from '../server/lib/scenario'
import { conversations } from '../tests/context-fixtures'
import { writeFileSync } from 'node:fs'
const samples = conversations.map((texts, n) => {
  let s = begin(n, false, 0)
  for (const text of texts) {
    if (s.finish) break
    s = simulate(s, text, 2300)
  }
  const replies = s.logs.map((x) => x.messages.join(' '))
  return {
    n,
    duplicateReplies: replies.length - new Set(replies).size,
    exchange: s.logs.map(({ text, messages, tag, emotion, delta }) => ({
      text,
      messages,
      tag,
      emotion,
      delta,
    })),
  }
})
console.log(samples.map((x) => x.duplicateReplies))
console.log(samples[2].exchange.map((x) => x.messages.join(' ')).join('\n'))
writeFileSync(
  'docs/evidence/dialogue-' + (process.argv[2] || 'after') + '.json',
  JSON.stringify(samples, null, 2),
)
