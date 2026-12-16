// Short-lived, extractive memory. Only player-authored evidence in this
// particular game can supply a fact. No inference, storage or cross-game lookup.
import type { State } from './rules'

const kin =
  '(?:好朋友|朋友|家人|女友|男友|同事|同學|室友|學長|學姐|姐姐|姊姊|哥哥|妹妹|弟弟|爸爸|媽媽|爺爺|奶奶|外公|外婆|爸|媽|哥|姐|姊|弟|妹)'
const person = new RegExp('我?(?:的)?(' + kin + ')')
const giving = new RegExp(
  '(?:買|準備|織|挑|訂|做|選|畫|拿|找)(?:好|了)?(?:一|兩)?(?:條|束|雙|張|盒|個|隻|本|本書|件|頂|支|份|瓶|副|對|枝|包)?([一-龥a-zA-Z0-9]{2,16}?)(?:要|想|打算|準備|來)?(?:送給?|給)我?(?:的)?(' +
    kin +
    ')',
)
const inverse = new RegExp(
  '(?:要|想|打算|準備)?(?:送給?|給|幫|替)我?(?:的)?(' +
    kin +
    ')(?:挑|選|買|做|準備|訂|織)?(?:了)?(?:一|兩)?(?:條|束|雙|張|盒|個|隻|本|件|頂|支|份|瓶|副|對|枝|包)?([一-龥a-zA-Z0-9]{2,14}?)(?:$|當|作為|做為|因為|準備|[，。！、,\\s])',
)
const pet =
  /(?:我家|我養的|我的|我有一[隻個])?(貓咪?|狗狗?|兔子|鸚鵡|柴犬|柯基|倉鼠)(?:[，,。 ]?(?:牠|他|她|它))?(?:的名字|名字|名)?(?:叫做?|是)([a-zA-Z一-龥]{1,9}?)(?:$|[，。！,\s]|牠|今年|最近|是一)/
const uncertain =
  /[?？]|如果|沒買|不打算|還沒決定|考慮|也許|可能|要不要|你想|妳想|你要|妳要|你有|妳有|什麼|不送|沒有要|還沒買|別幫/
const canonical = (w: string) => w.replace(/(爸|媽|哥|姐|姊|弟|妹)\1?/g, '$1').replaceAll('姊', '姐')
type Fact = { owner: string; item: string; at: number }
const colors =
  /(?:深|淺|亮|暗|天|海|湖|草|墨|米|粉|酒|橄欖|寶|桃)?(?:藍|紅|綠|黃|白|黑|粉|紫|橘|橙|灰|棕|咖啡|金|銀)色/g
const hasChange = /(?:改成|改送|換成|更正|打錯|記錯|寫錯|是送|其實是|應該是|不是|說錯|講錯|弄錯|正確是|才對)/
const simplified = (item: string) => item.replace(/色的/g, '色').replace(/(?:啦|喔|啊|才對)+$/, '')
function colorCorrection(prev: Fact, line: string, i: number): Fact | undefined {
  // Amend just the colour of the existing item. A colour mentioned for
  // another object or a different preference is not a gift correction.
  if (!hasChange.test(line) || /喜歡|偏好|最愛|想要|貓|狗|名字|照片|天氣|牆壁|背景|燈光|衣服穿/.test(line))
    return
  const base = prev.item.replace(colors, '').replace(/^的/, '')
  if (base.length < 1) return
  const parts = line.split(/[，。！、,！!；\s]+/).filter(Boolean)
  let color = '',
    negated = false
  for (const part of parts) {
    for (const m of part.matchAll(colors)) {
      const left = part.slice(0, m.index)
      const right = part.slice(m.index! + m[0].length).replace(/^的/, '')
      if (/不是|不對|沒有/.test(left.slice(-2))) {
        if (prev.item.includes(m[0])) negated = true
        continue
      }
      if (right && !right.startsWith(base) && !/^(?:才對|那條|那個|那件|啦|啊|喔|我說錯了|不是)/.test(right))
        continue
      if (
        !right.startsWith(base) &&
        !/(?:改成|換成|是|改送|更正|改為|顏色|色|打錯|說錯|記錯|弄錯|講錯|寫錯|成了)$/.test(left) &&
        !(left === '' && parts.length > 1)
      )
        continue
      color = m[0]
    }
  }
  if (!color && !negated) return
  return { item: color + base, at: i, owner: prev.owner }
}
export function personal(s: State, text: string) {
  const rows = [...s.logs.map((l) => l.text), text]
  let gift: Fact | undefined, animal: Fact | undefined
  rows.forEach((v, i) => {
    const line = v.trim().replace(/(呀|啦|喔|耶|欸|啊|囉|～|~)+$/, '')
    if (/(?:取消|放棄|算了|不送了|不買了|不打算送|最後沒買|退掉|退了|不想再提)/.test(line)) gift = undefined
    if (
      uncertain.test(line) ||
      /^(?:你|妳|他|她|別人|同事|我朋友|朋友|家人)(?:家|的|有|養|要|送|買|剛)/.test(line)
    )
      return
    const whatFirst = line.match(giving)
    const whoFirst = line.match(inverse)
    const item = whatFirst?.[1] || whoFirst?.[2]
    const owner = whatFirst?.[2] || whoFirst?.[1]
    if (item && owner && !/禮物|東西|什麼|幫忙|不是|沒有|想想|喜歡|要去/.test(item))
      gift = { item: simplified(item), owner, at: i }
    else if (gift && hasChange.test(line)) {
      const updated = colorCorrection(gift, line, i)
      if (updated) gift = updated
      const changes = line
        .split(/不是[^，,。]{1,12}[，,。]?是|改成|改送|換成|其實是|應該是|更正|說錯|打錯|寫錯|記錯|是送/)
        .filter(Boolean)
      const now = changes.at(-1) || ''
      const newOwner = now.match(person)?.[1]
      const newItem = now.match(
        /^(?:[，,。]|最後|換|要|是|買|送|了|一|條|個|件|雙|支|盒|隻|張|本)*([一-龥a-zA-Z]{2,10})[。！!，,]?$/,
      )?.[1]
      if (
        newOwner &&
        !now.includes('不是' + newOwner) &&
        /送|買|給|其實是|是[我家親]?(?:姊|妹|哥|弟|姐|媽|爸|朋友|同事)|改成/.test(line)
      )
        gift = { ...gift, owner: newOwner, at: i }
      else if (
        !updated &&
        newItem &&
        /改成|改送|換成/.test(line) &&
        !/叫|名字|顏色|寵物|地點|時間|明天|貓|狗/.test(line)
      )
        gift = { ...gift, item: simplified(newItem), at: i }
      else if (!updated && /不是.{0,6}(送|給)/.test(line)) gift = undefined
    }
    const m = line.match(pet)
    if (m && !/什麼|一隻|你的|牠的|我家/.test(m[2])) animal = { item: m[2], owner: m[1], at: i }
    if (animal && /叫|名/.test(line) && /打錯|更正|其實叫|改名|記錯/.test(line)) {
      const label = line.match(/(?:其實叫|改名叫?|是叫|正確是|叫)([一-龥a-zA-Z]{1,8})[。！]?$/)
      if (label) animal = { ...animal, item: label[1], at: i }
    }
  })
  return { gift, animal }
}

function grounded(text: string) {
  return /記得|還記|記不記得|考考|剛才|剛剛|之前|我說過|我提過/.test(text)
}
function giftQuestion(t: string) {
  return /送|禮物|挑|買|收禮/.test(t) && /記得|還記|考考|誰|什麼|哪個|啥|顏色/.test(t)
}
function petQuestion(t: string) {
  return /貓|狗|兔|鸚鵡|倉鼠|牠|寵物|柴犬|柯基/.test(t) && /名|叫/.test(t)
}
export function memoryHint(s: State, text: string) {
  const { gift, animal } = personal(s, text)
  const focus = []
  const now = s.logs.length
  if (
    gift &&
    (gift.at === now || giftQuestion(text) || (/這個|適合|她|他|禮物|顏色/.test(text) && now - gift.at <= 2))
  ) {
    focus.push('玩家要送「' + gift.owner + '」的禮物是「' + gift.item + '」。')
  }
  if (animal && (animal.at === now || petQuestion(text) || (/牠/.test(text) && now - animal.at <= 3))) {
    focus.push('玩家的' + animal.owner + '叫「' + animal.item + '」。')
  }
  return focus.join('')
}
export function validateRecall(s: State, text: string, reply: string) {
  if (!grounded(text) && !/我(家|的|要|買|送|剛|上次|那|提過)/.test(text)) return
  const { gift, animal } = personal(s, text)
  if (
    gift &&
    gift.at < s.logs.length &&
    giftQuestion(text) &&
    !/你要送|我該|妳要送|要送你|還能送|建議|覺得|想法|合適|適合|另外|送得好/.test(text)
  ) {
    const word = canonical(simplified(reply))
    const owner = canonical(gift.owner)
    const needsOwner = /誰|給誰|哪位/.test(text)
    const needsItem = /什麼|禮物|哪個|啥|顏色/.test(text)
    const wrongPerson = [...reply.matchAll(new RegExp(kin, 'g'))].some((x) => canonical(x[0]) !== owner)
    const color = gift.item.match(colors)?.[0]
    const saysColor = reply.match(colors) || []
    const correctColor = !color || !saysColor.length || saysColor.at(-1) === color
    const correctItem =
      correctColor &&
      (word.includes(canonical(gift.item)) ||
        (!/顏色|什麼色/.test(text) && word.includes(canonical(gift.item.slice(-2)))))
    if (
      wrongPerson ||
      !correctColor ||
      (needsOwner && !word.includes(owner)) ||
      (needsItem && !correctItem) ||
      /不記得|忘了|沒說|不清楚|我(要|會)送我/.test(reply)
    )
      return '記得呀，你要送' + gift.owner + gift.item + '。'
  }
  if (
    animal &&
    animal.at < s.logs.length &&
    petQuestion(text) &&
    !reply.includes(animal.item) &&
    !/(你家|妳家|你養|妳養)/.test(text)
  )
    return '你說你家的' + animal.owner + '叫' + animal.item + '呀。'
}
