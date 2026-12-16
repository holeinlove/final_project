import { generate } from '../server/lib/provider'
import { initial } from '../server/lib/rules'
process.env.LOCAL_AI_URL ??= 'http://127.0.0.1:8184'
const n = Number(process.argv[2] || 0)
const s = initial(
  n,
  { adult: true, nickname: '小雨', job: '', style: '', hobbies: ['看海'], prefer: '皆可' },
  'live',
  { seconds: 30, force: false },
  'test',
  5,
)
console.time('LLM')
console.log(
  await generate(s, process.argv[3] || '今天上班好累', '', (t) => console.log((t as { raw: string }).raw)),
)
console.timeEnd('LLM')
