import fs from 'node:fs'
import { initial } from '../server/lib/rules'
import { respond } from '../server/lib/turn'
import { cast } from '../shared/data'
const a = []
const profile = {
  adult: true,
  nickname: '小雨',
  job: '',
  style: '',
  hobbies: ['旅行'],
  prefer: '皆可' as const,
}
process.env.LOCAL_AI_URL ??= 'http://127.0.0.1:8184'
const examples = [
  ['你也玩魔物獵人喔？我最近一直卡在同一隻怪哈哈', '每天都打電動，你也太廢了吧'],
  ['你拍街景是喜歡那個地方，還是喜歡當下的感覺？', '你一定對每個女生都這樣吧？'],
  ['你今天那套穿搭很好看，配色很像你之前拍的市集照片', '我保證一輩子都不會讓妳受傷'],
  ['我下午去走走，晚點再跟妳分享照片', '妳怎麼都不秒回？以後要先跟我報備'],
]
for (let n = 0; n < 4; n++) {
  for (const text of ['今天上班好累', ...examples[n]]) {
    const s = initial(n, profile, 'live', { seconds: 30, force: false }, 'probe', 5)
    let call: unknown
    try {
      const before = Date.now(),
        after = await respond(s, text, 2700, (r) => (call = r)),
        change = after.logs[0]
      const ms = Date.now() - before
      console.log(
        cast[n].name,
        text,
        change.messages.join('｜'),
        change.emotion,
        change.tag,
        change.delta,
        ms,
      )
      a.push({ name: cast[n].name, text, call, ms, change })
    } catch (e) {
      console.log((e as Error).message)
      a.push({ text, call, error: (e as Error).message })
    }
    fs.writeFileSync('docs/evidence/' + (process.argv[2] || 'qa-probe') + '.json', JSON.stringify(a, null, 2))
  }
}
