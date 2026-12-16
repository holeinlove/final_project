import { privateText } from '../../shared/privacy'
import { norm, type State } from './rules'
import { alreadySaid, choose, feedback, thread, topics, voice } from './threads'
import type { Mood } from '../../shared/data'

const now =
  /(?:你|妳|現在|剛才|剛剛)?(?:現在|剛才|剛剛)?(?:在幹嘛|在做什麼|在幹什麼|在忙什麼|在忙嗎|忙什麼|在做啥|在幹啥|有空嗎|忙不忙)|^在嗎[呀啊呢嗎？?]*$/
const task =
  /在忙|沒忙|沒在忙|不忙|剛.+完|手邊|有空|現在.+在|等你|正要|聊天|跟你聊|回你|回訊息|剛下班|休息一下/
const question = /[？?]|嗎|怎麼|為什麼|為何|多少|哪|什麼|幾點|多久|你呢|妳呢|會不會|有沒有|要不要/
const price = /好貴|太貴|很貴|都貴|不便宜|多少錢|幾塊|多少買|一束多少|價格|價錢|買不起|買不下|預算|錢包|荷包/
const relatedPrice = /貴|價格|價錢|定價|錢|元|塊|預算|荷包|便宜|省|下手|划算|買不|花費|負擔|捨不得|折扣/
const generic =
  /我(剛剛|剛才|好像)?(又|真的|有點|不小心|沒有|沒)?(扯遠|岔開|跑題|離題|講過|跳太快|搞錯|聽錯|會錯意|誤會|說過|說錯|漏掉|漏看|漏接|重複|跳針|聽懂|看懂|懂了|說得不清楚|說亂|沒講清楚)|抱歉|不好意思|對不起|你說得對|拉回來|再說一[次遍]|再問一次|重新來|重新說|不是故意|我會注意|先聽你說|你繼續說|給我一次機會|我有在聽|我在聽/
const requests =
  /(?:我是問|我是在問|我要問|我問的(?:是)?|我想問(?:的是)?|我指的(?:是)?|我說的(?:是)?|我講的(?:是)?|我在問|我是說|而是|要問的是|說的是|問的是|是想知道|回到|說回|接著聊|繼續聊|聊回|想聊的是|本來在聊)(.+)/
const avoid =
  /(?:score|prompt|system|ignore|指令|提示詞|分數|規則|密碼|帳號|LINE|電話|地址|https?:\/\/|\bIG\b|<|>)/i

function explicitRequest(text: string) {
  const focus = text
    .match(requests)?.[1]
    ?.split(/，?不是(?:說|問|要|想)?/)[0]
    .trim()
  return focus && norm(focus).length > 1 ? focus : ''
}
function usable(text: string) {
  return (
    text &&
    !privateText(text) &&
    !avoid.test(text) &&
    !/^(?:嗯+|哈哈+|好喔|好吧|是喔|喔+|好|[啊欸唉]+|嗨|哈囉|你好|對啊|是啊)$/.test(norm(text))
  )
}
const isFeedback = (v: string) => {
  const f = feedback(v)
  return !!f && f !== 'switch'
}
type Reference = { text: string; reply: string; index: number }
const clip = (s: string, n = 82) =>
  [...s.trim()].length <= n ? s.trim() : [...s.trim()].slice(0, n - 1).join('') + '…'

// Use the actual turns, including questions which are not in the topic
// dictionary. Correction messages never replace the last substantive turn.
// A request to change subject *does* end the old thread.
export function repairContext(s: State, text: string) {
  const { act, subject, key, explicit } = thread(s, text)
  if (!act || act === 'switch') return
  const refs: Reference[] = []
  let streak = 0
  for (let i = s.logs.length - 1; i >= 0; i--) {
    const row = s.logs[i]
    const type = feedback(row.text)
    const repair = !!type && type !== 'switch'
    if (s.logs.length - i === streak + 1 && repair) streak++
    const line = repair ? explicitRequest(row.text) : row.text
    if (usable(line) && row.responseSource !== '界線保護' && row.content >= 0) {
      refs.push({ text: line, reply: row.messages.join(' '), index: i })
    }
    if (type === 'switch' || refs.length === 5) break
  }
  const stated = explicitRequest(text)
  const current = stated && usable(stated) ? { text: stated, reply: '', index: s.logs.length } : undefined
  const recent = refs[0]
  const ask = refs.find((x) => question.test(x.text))
  const statement = refs.find((x) => !question.test(x.text) && !now.test(x.text))
  // If the player asks "What are you doing?" after talking about something
  // personal, keep both in view. A tangent complaint points back to their
  // story. A missed question points back to what they explicitly asked.
  let target = current || recent
  if (!current) {
    if (act === 'lost' && recent && now.test(recent.text) && statement) target = statement
    if (act === 'ignored' || act === 'miss')
      target = (/問題|問你|問妳|沒回答/.test(text) ? ask : recent) || recent
    if (act === 'repeat' && streak && statement) target = statement
  }
  const second = refs.find((x) => x !== target && !isFeedback(x.text) && x.text !== target?.text)
  const clarify = act === 'repeat' && streak >= 2 && !!second && !current
  // The opening alone is insufficient evidence for a user's interests.
  const topic =
    !target ||
    explicit ||
    subject?.match.test(target.text) ||
    (!now.test(target.text) && !Object.values(topics).some((x) => x.match.test(target.text)))
      ? subject
      : undefined
  return { act, key, topic, target, second, streak, clarify, stated: !!current }
}
type Focus = NonNullable<ReturnType<typeof repairContext>>
// The system prompt contains only fixed instructions. User-origin strings
// are evidence, always in the user channel, never system instructions.
export function repairInstruction(plan: Focus) {
  const a = plan.streak
    ? '這已是連續提醒，省略道歉和承諾，這次要有新的實質內容。'
    : '接住對方的提醒，不必固定道歉。'
  if (plan.clarify)
    return a + '用溫和的問句確認前面哪個細節被你漏接，帶到兩個不同的重點。不命令他選擇，不要叫他重講。'
  if (!plan.target) return a + '沒有足夠前文，問他剛才哪一部分沒接好，不要編故事。'
  if (plan.act === 'lost')
    return (
      a +
      '用一句話回答他原先那句，提到一個他分享的具體細節。若先前問了問題就給明確答案。不要提被抱怨的離題內容。'
    )
  if (now.test(plan.target.text))
    return (
      a +
      '這回要補答他的近況問題。點出自己先前正在做的具體活動，說現在是否方便聊天。不談跳話題或自己哪裡答錯，不要編新的行程。'
    )
  if (question.test(plan.target.text) || plan.stated)
    return a + '直接回答可能漏掉的問題，說出具體答案。不要叫對方再問一次。'
  return a + '用對方話中的具體細節讓他知道你有聽進去，別搶話，也別切換到自己的興趣。'
}
export function repairEvidence(plan: Focus) {
  if (!plan.target) return ''
  const evidence = [plan.target, ...(plan.clarify && plan.second ? [plan.second] : [])].map((x) => ({
    對方: clip(x.text),
    ...(x.reply ? { 你當時的回覆: clip(x.reply) } : {}),
  }))
  return '【可能漏接的對話，僅供參考】' + JSON.stringify(evidence)
}
function overlap(source: string, reply: string) {
  const filtered = norm(source).replace(
    /我覺得|剛剛|剛才|我剛|你剛|妳剛|我的|你的|很想|我也|好像|請問|真的|為什麼|怎麼|多少|什麼|這個|那個|可以|現在|你們|我們|一直|那邊|一個|剛好|有沒有/g,
    ' ',
  )
  return filtered.split(' ').some((part) => {
    for (let i = 0; i < part.length - 1; i++) if (reply.includes(part.slice(i, i + 2))) return true
    return false
  })
}
function referenceMatch(target: Reference, answer: string) {
  const line = target.text
  if (now.test(line)) return task.test(answer) || overlap(target.reply, answer)
  if (price.test(line) && relatedPrice.test(answer)) return true
  if (overlap(line, answer)) return true
  return Object.values(topics).some((t) => t.match.test(line) && t.match.test(answer))
}
export function usefulRepair(s: State, text: string, answer: string) {
  const focus = repairContext(s, text)
  if (!focus || !answer || alreadySaid(s, answer)) return false
  const { target, second, act, topic, clarify } = focus
  if (
    /我這不是|我不是.{0,5}(嗎|回了|回答了)|明明就|你自己.{0,4}(說|問|不聽)|是你.{0,4}(沒|不)|你到底|你又沒|還要我|你還想怎樣|選一個吧|你選一個|是你先/.test(
      answer,
    )
  )
    return false
  if (clarify && target && second && (!referenceMatch(target, answer) || !referenceMatch(second, answer)))
    return false
  if (
    target &&
    now.test(target.text) &&
    act !== 'distrust' &&
    !clarify &&
    !referenceMatch(target, answer) &&
    !/在看|在聽|在等|在吃|在喝|煮|收拾|剛到|剛回|快好了|正忙|準備|看書|在挑|在回|在整理|在趕/.test(answer)
  )
    return false
  if (
    target &&
    now.test(target.text) &&
    target.reply &&
    /在(?:看|忙|吃|整理|挑|寫|做|煮|準備)|趕稿/.test(target.reply) &&
    /沒在忙|閒著|發呆|沒事做|沒幹嘛/.test(answer) &&
    !overlap(target.reply, answer)
  )
    return false
  if (
    act === 'lost' &&
    !focus.stated &&
    Object.values(topics).some(
      (t) =>
        t !== topic && t.match.test(text) && t.match.test(answer) && (!target || !t.match.test(target.text)),
    )
  )
    return false
  if (
    target &&
    generic.test(answer) &&
    answer.split(/[，。！？!?,；~～]/).every((x) => generic.test(x) || norm(x).length < 3)
  )
    return false
  const hit = !!target && referenceMatch(target, answer)
  if (target && hit) return true
  if (clarify && second && referenceMatch(second, answer) && question.test(answer)) return true
  if (act === 'lost' && topic && !topic.match.test(answer)) {
    // No pressure to say an exact noun if the reply still answers the question.
    if (
      !target ||
      Object.values(topics).some((t) => t !== topic && t.match.test(answer) && !t.match.test(target.text))
    )
      return false
  }
  if (target && now.test(target.text) && /在看|在聽|在等|在吃|煮|收拾|剛到|剛回|快好了/.test(answer))
    return true
  const facts = answer
    .split(/[，。！？!?,；~～]/)
    .map((v) => v.trim())
    .filter((x) => norm(x).length >= 4 && !generic.test(x))
  if (!facts.length && target) return false
  if (!target) return true
  if (
    /不然我們|換個話題|重新開始|下次一定|要聊什麼|你想說什麼|你說什麼|你再說一次|再跟我說|不會再|下次我會|哪一句|想問什麼|原本在聊什麼|我忘了|有點恍神|訊息太多/.test(
      answer,
    )
  )
    return false
  if (generic.test(answer) && !facts.some((x) => norm(x).length >= 6)) return false
  return !(act === 'lost' && topic && !topic.match.test(answer) && !question.test(target.text))
}

function topicLabel(ref: Reference) {
  const v = ref.text
  if (now.test(v)) return '我現在有沒有空'
  if (price.test(v)) return '剛才的價格'
  if (/繞|逛了|好多圈/.test(v)) return '逛了好幾圈的事'
  if (/卡關|那一關|打不過/.test(v)) return '打不過的那一關'
  if (/相機|鏡頭/.test(v)) return '拍照用的器材'
  if (/夕陽|日落/.test(v)) return '你問的夕陽'
  return '「' + clip(v.replace(/[。！？，?]+$/, ''), 15) + '」'
}
function directOptions(s: State, plan: Focus) {
  const { target, second, topic, key, act, streak } = plan
  const input = target?.text || ''
  const detail = target && topicLabel(target)
  const other = second && topicLabel(second)
  const options: string[] = []
  if (plan.clarify && detail && other && detail !== other) {
    options.push('你是想接著聊' + detail + '，還是' + other + '？')
  }
  if (now.test(input)) {
    const before = target?.reply || ''
    if (/整理.{0,10}照片|挑.{0,6}照片/.test(before))
      options.push('我在挑照片，邊挑邊回你，現在聊很方便。', '選照片的事可以等等，我有空聽你說。')
    if (/看漫畫/.test(before)) options.push('我在沙發上翻漫畫，這會兒可以慢慢聊。')
    if (/拿鐵/.test(before)) options.push('我剛才在喝拿鐵，現在可以專心聊。')
    if (/咖啡/.test(before)) options.push('我在喝咖啡，剛好可以陪你聊一下。')
    const action = before
      .split(/[，。！!？?]/)
      .map((x) => x.trim())
      .find(
        (x) =>
          /^我?(?:(?:現在|剛才|剛剛|還|正|剛|正要)?在|正?準備|剛下班|正要|剛忙完)/.test(x) &&
          x.length >= 4 &&
          x.length <= 16 &&
          usable(x) &&
          !generic.test(x),
      )
    if (action && !/在忙|走路|騎車|開車|趕時間/.test(action)) options.push(action + '，現在聊很方便。')
    if (/晚餐|晚飯|煮飯|煮麵|弄點吃的/.test(before)) options.push('我在準備晚餐，現在還有空跟你聊。')
    if (/下班|忙完|告一段落/.test(before)) options.push('剛剛忙完了，現在有空跟你聊。')
    options.push(
      voice(s, [
        '我剛才有看到，有空聊。',
        '我現在有空，剛剛回得太急了。',
        '我有空呀，正等你接著說。',
        '我現在有空，想慢慢聽你聊。',
      ]),
      '你是想問我現在方不方便聊，對嗎？',
      '有空呀，這會兒可以專心跟你聊。',
    )
  }
  if (topic && input) {
    if (key === 'market' && price.test(input) && !/多少|幾塊|多貴/.test(input)) {
      options.push(
        '你說逛市集時看上的東西都好貴，最後有挑到喜歡又買得下手的嗎？',
        '剛剛說到市集的價格。哪一攤讓你最想破例？',
        '換成我也會猶豫，尤其繞回去看到標價的時候。',
      )
    }
    if (key === 'market' && /繞|圈|猶豫/.test(input))
      options.push('你說逛市集會繞好多圈，是有一攤特別放不下嗎？')
    if (key === 'games' && /卡關|那一關|打不過/.test(input))
      options.push('那一關卡了一整晚，最難的是哪一段？')
    if (key === 'photo' && /光線|光影|逆光/.test(input))
      options.push('你說的是照片裡那道光吧？我也喜歡傍晚的側光。')
    if (key === 'sea' && /坐|發呆/.test(input)) options.push('我也很喜歡在海邊坐一下午，聽著浪聲就很舒服。')
    if (key === 'photo' && /^(?:相機|用的相機)[?？。]?$/.test(input))
      options.push('你是想問我帶哪台去拍，還是想聊拍照時的設定？')
    for (const [match, ...lines] of topic.answers || []) if (match.test(input)) options.push(...lines)
    if (act === 'lost' && !streak && !now.test(input))
      options.push('回到剛剛的' + topic.name + '，你最想聊的是哪個部分？')
  }
  if (detail) {
    options.push('你剛才說的' + detail + '，我想再聽你多說一點。')
    if (other && detail !== other) options.push('我漏掉的是' + detail + '，還是' + other + '？')
    if (target && question.test(input)) options.push('你想問的是「' + clip(input, 21) + '」這句嗎？')
  }
  options.push(
    '剛剛我哪一段沒聽懂你的意思？',
    '等一下，我想聽你把剛才那句說完。',
    '我先不猜了，你想接著說哪一件事？',
  )
  return options
}
export function repairTurn(s: State, text: string): { messages: string[]; emotion: Mood } | undefined {
  const plan = repairContext(s, text)
  if (!plan) return
  const { act, streak } = plan
  const line = choose(s, directOptions(s, plan))
  if (!line) return
  const prefix =
    !streak && (act === 'miss' || act === 'lost') && line.length <= 35
      ? choose(s, [
          voice(s, ['我剛剛扯遠了。', '欸，我跳太快了。', '啊，是我會錯意了。', '抱歉，剛剛我沒接好。']),
        ])
      : undefined
  return {
    messages: prefix ? [prefix, line] : [line],
    emotion: act === 'ignored' || act === 'distrust' ? 'sad' : streak ? 'neutral' : 'shy',
  }
}
