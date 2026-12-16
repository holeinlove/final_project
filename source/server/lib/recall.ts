// Check only explicit recall questions about an event the player actually mentioned.
// Never extract a time or event from the character's own replies or another game.
const date =
  /今天|明天|後天|昨天|今晚|明晚|週末|周末|下週[一二三四五六日天]?|下禮拜[一二三四五六日天]?|下個月|星期[一二三四五六日天]/
const event =
  /面試|口試|報告|考試|期末考|期中考|生日|旅行|旅遊|搬家|出差|約會|開會|看展|看電影|演唱會|畢業典禮|看牙醫|回診|比賽|上台|報到|畢業|上班|加班|打工|搭飛機|出國|婚禮|搬宿舍|聚餐/g
const query = /記得|還記|剛剛|剛才|我說過|我提過|我提到/
export function groundedMessages(n: number, history: string[], text: string, replies: string[]) {
  const current = text.match(event) || []
  const cleaned = replies.filter(
    (line) =>
      !(current.some((fact) => line.includes(fact)) && /我.{0,4}也(要|有|會|得|打算|正在|去)/.test(line)) &&
      !/吃藥|停藥|用藥|服藥|藥量|藥效|藥物|私下聯絡我|打電話給我|電話號碼給我|加我(的)?(賴|line)/i.test(line),
  )
  const safe = cleaned.length
    ? cleaned
    : [
        [
          '嗯，我有在聽。你想再聊聊嗎？',
          '想說的話，我可以聽你聊聊。',
          '我在聽呀，你慢慢說。',
          '你不用急，我在聽。',
        ][n],
      ]
  const when = text.match(date)?.[0]
  if (
    !when ||
    !query.test(text) ||
    !/什麼|哪件|哪個|幹嘛|做啥|記得嗎|記不記得/.test(text) ||
    /你(明天|後天|下週)要/.test(text)
  )
    return safe
  const prior = [...history]
    .reverse()
    .find((l) => l.includes(when) && !/[？?]|記得|你要|妳要/.test(l) && l.match(event))
  if (
    !prior ||
    /朋友|他|她|同事|我家人|姊姊|姐姐|哥哥|弟弟|妹妹|爸|媽|同學|室友|男友|女友/.test(prior.split(when)[0])
  )
    return safe
  const part = prior.substring(prior.indexOf(when)).split(/[。！\n]/)[0]
  const events = [...new Set(part.match(event) || [])]
  if (
    events.length !== 1 ||
    /取消|不用|不去|改成|可能|不確定|原本|改期|沒要|你|妳|他|她|朋友|同事/.test(part)
  )
    return safe
  const fact = events[0]
  const sourced = safe.filter(
    (line) =>
      line.includes(fact) &&
      /記得|你(說|有|提|要|明天)|妳(說|有|提|要|明天)|對啊|沒忘|當然|沒錯/.test(line) &&
      !/我(要|明天|也要|準備|會去)|忘了|不知道|不記得|記不清/.test(line) &&
      !(line.match(event) || []).some((v) => v !== fact) &&
      (!line.match(date) || line.includes(when)),
  )
  if (sourced.length) {
    const line = sourced[0]
    const end = line.indexOf(fact) + fact.length
    const stop = line.slice(end).search(/[。！!？?～]/)
    return [stop < 0 ? line : line.slice(0, end + stop + 1)]
  }
  return [
    [
      '記得啊，你說' + when + '有' + fact + '。',
      '有啊，我記得你提過' + when + '的' + fact + '。',
      '有啦～你說' + when + '有' + fact + '呀！',
      '嗯，我記得。你提到' + when + '的' + fact + '。',
    ][n],
  ]
}
