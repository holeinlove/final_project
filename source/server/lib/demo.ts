import { cues, help, guard, observation } from './coach'
import { type State, type Output, type Tag, values, norm } from './rules'
import { cast } from '../../shared/data'
import { repairTurn } from './repair'
import { choose, voice, alreadySaid, thread, topicLine, fingerprint } from './threads'
import { groundedMessages } from './recall'
import { boundaryReply } from './boundary'

const greetings = [
  '嗨，我回訊息有點慢，剛才在找眼鏡哈哈。',
  '嗨！你今天過得怎麼樣？',
  '嗨嗨，你來啦！今天有什麼好玩的？',
  '嗨，很高興認識你。今天還好嗎？',
]
const doing = [
  '剛下班，在沙發上看漫畫。今天大概就這樣懶到底了。',
  '剛在整理上週的照片，選了半天還是選不出來。',
  '我在整理剛才逛市集拍的照片呀，想挑一張發限動。',
  '剛泡了杯咖啡，在窗邊坐一下。',
]
const feeling = [
  '嗯，辛苦了。有時候我下班也只想把自己丟在沙發上。',
  '辛苦啦。今天是事情特別多，還是遇到什麼很耗力的事？',
  '欸，今天辛苦了啦。要不要先吃點喜歡的東西，讓自己喘一下？',
  '辛苦了。不急著打字，先讓自己休息一下也可以。',
]
const rest = [
  '好，我先去緩一下。有空再聊。',
  '謝啦，那我先忙完手邊的事。',
  '好啦，那我就安心去忙囉。',
  '好，謝謝你讓我照自己的步調來。',
]
const perspective = [
  '我也覺得要留一點自己的時間，不然下班後還像在上班。',
  '能自己決定怎麼過一個下午，對我來說就很充電。',
  '我會特地留一段時間做自己喜歡的事，不用拍也不用發文，純開心。',
  '獨處對我滿重要的。先照顧好自己，才有心力和人相處。',
]
const recharge = [
  '我通常開一局遊戲，或乾脆躺著看漫畫。',
  '我會放張唱片，等一面播完才去看手機。',
  '我最喜歡把妝卸掉、換睡衣，窩在沙發看劇。',
  '我會到附近走走，安靜一下就很舒服。',
]
const emptyReply = [
  '有點沒聽懂，能舉個例子嗎？',
  '等等，讓我跟上你的思路。',
  '欸我先確認，你是認真還是開玩笑？',
  '我還拿不準你的意思，怕自己會錯意。',
]
const safeNext = [
  '我在聽，想從哪裡開始說都可以。',
  '我對這件事還不太熟，想先聽聽你的看法。',
  '嗯，你願意多講一點剛才那句嗎？',
  '猜錯就尷尬了，給我一點提示吧。',
  '我有點好奇，你是怎麼想到這個的？',
  '原來你會從這個角度看事情。',
  '你說的那件事，是最近才發生的嗎？',
  '讓我想一下怎麼回比較好。',
  '感覺這話還有下半句。',
  '先不下結論，我想聽完。',
  '我現在一時還不知道怎麼接。',
  '你可以直接跟我說你在意哪一點。',
  '我有聽見，先留一點時間讓我消化。',
]
const quiet = [
  '嗯嗯，慢慢聊就好。',
  '好，那我先不追問。',
  '我有點拿不準你還想不想繼續聊。',
  '你現在是不是不太方便打字？',
  '不用勉強找話題，想說再說就好。',
  '我們可以先停一下。',
  '你想聊的時候，再跟我說吧。',
  '我可以等，不用急著回。',
  '也可以換個你比較想聊的。',
  '好喔，先這樣也行。',
  '我先安靜一下。',
  '嗯，留點空白吧。',
]
const gentleBoundaries = [
  '這個說法我有點不舒服。',
  '先等等，我想讓你知道我會介意。',
  '希望你可以尊重一下我的感受。',
  '我不想被這樣對待。',
  '這樣我會有點想退開。',
  '我們慢一點好嗎？',
  '請別再這樣說了。',
  '聽到這句我有點難接。',
  '我想先把我的界線講清楚。',
  '我需要一點空間。',
  '這件事我想照自己的步調來。',
  '這樣讓我有壓力。',
]
const invitation = [
  '有點突然欸，我們再多聊一下好嗎？',
  '我想先認識你一陣子，再來想見面的事。',
  '進度有點快，先別約啦。',
  '我想慢慢來，現在還太早了。',
]
type Signal = ReturnType<typeof cues>
type Context = ReturnType<typeof thread>
function direct(s: State, text: string, signal: Signal, ctx: Context) {
  const t = norm(text)
  const v = (opts: string[]) => voice(s, opts)
  const pick = (...opts: (string | undefined)[]) => choose(s, opts)
  const prev = s.logs.at(-1)
  if (/(我叫|我的名字是|可以叫我)/.test(t) && !/叫什麼|你叫/.test(t))
    return pick('好，我記下來了。很高興認識你！', '那我就這樣叫你囉。')
  if (/我叫什麼|我的(暱稱|名字)|還記得我是誰/.test(t)) {
    const nick =
      s.logs
        .map((l) => l.text.match(/(?:我叫|我的名字是|可以叫我)([\p{L}\d]{1,10})(?:[。,，！.!？?\s]|$)/u)?.[1])
        .filter(Boolean)
        .at(-1) || s.player.nickname
    if (/^[\p{L}\d]{1,12}$/u.test(nick))
      return pick('你是' + nick + '呀。', '我記得，' + nick + '。', '你跟我說的是' + nick + '。')
  }
  if (/你(是誰|叫什麼|的名字|的暱稱)|妳(是誰|叫什麼|的名字)|怎麼稱呼/.test(t))
    return pick(
      '我叫' + cast[s.n].name + '，叫我' + cast[s.n].name.slice(1) + '就好。',
      '叫我' + cast[s.n].name.slice(1) + '吧，聽起來比較自然。',
    )
  if (/幾歲|多大了|多大年紀|年紀多大/.test(t))
    return pick('我今年' + cast[s.n].age + '歲。', '我' + cast[s.n].age + '啦，你猜對了嗎？')
  if (
    /(你|妳).{0,4}(現在|剛剛)?(在幹嘛|在做什麼|在幹什麼|在忙什麼|在忙嗎|忙什麼|在做啥|在幹啥)|^(在嗎|在幹嘛|在忙嗎|你人呢|在做什麼|幹嘛呢)|現在.{0,3}(在做|在忙|幹嘛)/.test(
      t,
    ) &&
    !/工作|做什麼的|職業/.test(t)
  ) {
    const onMarket = ctx.key === 'market' && s.n === 2
    return pick(
      onMarket
        ? doing[s.n]
        : ctx.subject
          ? '現在正跟你聊' + ctx.subject.name + '呀，手邊的事剛好告一段落。'
          : doing[s.n],
      '現在有空，剛才的事已經忙完了。',
      '在喔，我有看到你的訊息。',
    )
  }
  if (/做什麼工作|做什麼的|是做什麼|職業|工作是什麼|工作內容|做哪一行/.test(t))
    return pick('我做的是' + cast[s.n].job + '這類的工作。', '我是' + cast[s.n].job + '，你有接觸過嗎？')
  if (
    /興趣是什麼|有什麼興趣|平常喜歡|平常都在|休假|放假都|週末都|假日都|休閒|平常做什麼/.test(t) &&
    !ctx.explicit
  )
    return pick(
      v([
        '我大多待在家打電動，玩累了就翻漫畫，滿宅的哈哈。',
        '我喜歡帶著相機到處晃，有空就找小展覽看。',
        '我放假最愛逛市集，偶爾也會去看場電影！',
        '我常一個人去散步，有時候帶本書找地方坐。',
      ]),
      '有空我最常做的就是' + cast[s.n].hobbies[0] + '。',
    )
  if (/今天過得|今天好嗎|你還好嗎|妳還好嗎|最近好嗎|近來如何|你今天怎|妳今天怎/.test(t))
    return pick(
      v([
        '還行，今天有個卡好久的問題終於解掉了。',
        '今天跑了幾個地方，有點忙但滿充實的。',
        '我今天心情還不錯耶，剛逛完市集，整個人都亮了。',
        '今天過得算平靜，這樣我就很滿足。',
      ]),
      '還好，現在終於有空坐下來了。',
    )
  if (/(怎麼|如何|通常).{0,5}(放鬆|充電|紓壓|休息)|放鬆的方法/.test(t))
    return pick(v(recharge), '我覺得最有用的還是先把手機放遠一點。')
  if (/(自己|留點|一個人).{0,8}(喜歡的事|自己的時間|獨處|自己做)|留.{0,3}時間.{0,3}自己/.test(t))
    return pick(v(perspective), '我其實滿怕生活裡連一點自己的時間都沒有。')
  if (/晚安|要睡了|去睡|先睡|睏了/.test(t)) return pick('晚安，今天好好睡。', '早點休息，做個好夢。')
  if (/早安|早呀|^早$/.test(t)) return pick('早安，希望今天有件讓你開心的小事。', '早啊，今天起得很早耶。')
  if (/^(嗨+|安安|你好|妳好|哈囉|哈嘍|hi+|hello+|hey+|午安|晚上好|在嗎)/i.test(t) && t.length <= 7)
    return pick(
      v(greetings),
      '哈囉，我有看到你打招呼了。',
      '在呀，你今天過得怎麼樣？',
      '已經打過招呼啦，接下來想聊什麼？',
    )
  if (/漏尿|尿褲子|尿了|尿急/.test(t))
    return pick(
      v([
        '欸，這個諧音轉得有點硬哈哈。',
        '哈哈，突然變成諧音梗大賽嗎？',
        '欸不是，這個梗有點太冷了啦。',
        '我知道你在開玩笑，不過這種梗我不太接得住。',
      ]),
      '好啦，我懂這個梗了。',
    )
  if (/^(謝謝|感謝|多謝|謝啦|謝囉)/.test(t) && t.length <= 9)
    return pick('不客氣，跟你聊這個我也滿開心的。', '小事啦，別客氣。')
  if (/^(掰掰|再見|先走了|我先走|下次見|bye|拜拜)/i.test(t))
    return pick('好呀，下次有空再聊。', '掰掰，祝你今天順利！')
  if (signal.compliment && !ctx.explicit)
    return pick(
      v([
        '謝啦，突然有點不習慣被這樣誇。',
        '欸，這句我會偷偷記一整天。',
        '嘴這麼甜，我差點就害羞了。',
        '謝謝，聽你這樣說我有點不好意思。',
      ]),
    )
  if (/喜歡(你|妳)|對(你|妳)心動|有點暈/.test(t))
    return pick(
      v([
        '欸，我突然有點打不出字了哈哈。',
        '被你這麼一說，我也有點心跳加速。',
        '等一下，你這句有點犯規耶。',
        '謝謝你願意說出來。我想多花點時間認識你。',
      ]),
    )
  if (/(好貴|買不起|很貴|超貴|太貴|荷包)/.test(t) && ctx.key !== 'market')
    return pick('真的會猶豫。我通常先放一晚，隔天再決定值不值得。', '如果會超出預算，我寧願等一等。')
  if (/(生日快樂|今天我生日|我今天生日|我的生日到了)/.test(t))
    return pick(/快樂/.test(t) ? '謝謝你還特別跟我說！' : '生日快樂！今天有沒有留一點時間給自己？')
  if (/好開心|超開心|錄取了|考上了|成功了|過關了|拿到offer|太好了/.test(t))
    return pick(
      v([
        '太好了欸，這很值得存檔紀念。',
        '欸太棒了！最想先跟誰分享這個好消息？',
        '哇！有夠替你開心，這一定要慶祝一下吧！',
        '真替你高興，你可以好好享受一下這個時刻。',
      ]),
    )
  if (
    /分手|失戀|不開心|心情差|委屈|心情不好|難過|好煩|好悶|壓力|焦慮|不順利|沮喪|想哭|傷心|孤單|很累|好累/.test(
      t,
    ) &&
    !signal.priorNo
  )
    return pick(
      /分手|失戀/.test(t) ? '分開這件事一定很不好受，現在不想講細節也沒關係。' : '',
      '聽起來真的不好受。想說的話我在聽。',
      '不用急著把事情說清楚，先讓自己喘一下。',
    )
  if (
    prev &&
    /^(真的嗎|是嗎|真的假的|怎麼說|為什麼|為啥|然後呢|之後呢|你呢|妳呢|那你呢|那妳呢)/.test(t) &&
    !ctx.subject
  ) {
    if (/忙|休息|累/.test(prev.messages.join(''))) return pick(v(recharge), '嗯，忙的時候我會忘記停下來。')
    return pick(v(perspective))
  }
  return undefined
}
function safety(s: State, text: string, tag: Tag) {
  const v = (lines: string[]) => voice(s, lines)
  const lines: Partial<Record<Tag, string[]>> = {
    INTERROGATION: [
      '一下子好多問題，換你也分享一點自己的事好嗎？',
      '慢一點，一次一題我比較接得住。',
      '有點像在面試耶，我也想了解你。',
    ],
    LOW_EFFORT: quiet.slice(2),
    INSULT: [...boundaryReply(s.n, tag, text, []), '我不喜歡被這樣說。', '這樣講真的有點傷人。'],
    PRESSURE: [...boundaryReply(s.n, tag, text, []), '我不想被催，請尊重我的時間。'],
    BOUNDARY_VIOLATION: [...boundaryReply(s.n, tag, text, []), '我已經拒絕了，請不要繼續逼我。'],
    DISMISS_EMOTION: ['可能你覺得沒什麼，但這真的會影響我。', '我希望你先聽我說完，不用急著替我下結論。'],
    LECTURE: ['我想自己決定怎麼做，可以先聽我說嗎？', '我比較想聽你的經驗，不太想被指揮。'],
    SUPERFICIAL_REPEAT: ['謝謝，但一直講長相我會有點尷尬。', '除了外表，你還想了解我的哪一面？'],
    PREMATURE_FLIRT: [v(invitation), '我們才剛認識，我還不想這麼快做決定。', '我想再多聊一陣子。'],
  }
  return choose(s, [...(lines[tag] || []), ...gentleBoundaries])!
}
function speak(s: State, text: string, signal: Signal, ctx: Context, tag: Tag): string {
  const v = (options: string[]) => voice(s, options)
  const pick = (...options: (string | undefined)[]) => choose(s, options)
  const t = norm(text)
  const q = ctx.subject
  const fresh = (...options: (string | undefined)[]) => pick(...options, ...safeNext)!
  if (values[tag] < 0) return safety(s, text, tag)
  if (tag === 'BOUNDARY_RESPECT')
    return fresh(v(rest), '好，那晚點再聊。謝謝你沒有催我。', '嗯，等方便的時候我們再接著說。')
  if (ctx.act === 'switch')
    return fresh(q ? topicLine(s, q, text) : '', '好，這個先放下。最近有沒有一件小事讓你滿開心的？')
  if (tag === 'REPAIR')
    return fresh(
      v([
        '嗯，沒事，講開就好。',
        '謝謝你願意調整，我懂了。',
        '好啦，有說清楚就好！',
        '嗯，謝謝你願意聽我說。',
      ]),
      '我知道你的意思了，謝謝你跟我說。',
    )
  if (tag === 'INVITE_TIMING')
    return fresh(
      '聽起來不錯，我想先看一下那天的安排。',
      '你想約哪個時段？我還要確認一下。',
      '我們先把時間地點聊清楚再決定吧。',
    )
  if (signal.fatigue && /面試/.test(t))
    return fresh(
      v([
        '面試喔？我之前面試也會緊張，祝你順利。',
        '面試前緊張很正常，祝你順利！',
        '面試加油！等你想分享了我再聽。',
        '面試前留點時間好好睡一覺。',
      ]),
      '面試難免會有壓力。你最擔心的是哪部分？',
    )
  if (signal.fatigue && /累|辛苦/.test(t))
    return fresh(v(feeling), '感覺今天真的耗了你很多力氣。', '先休息一下吧，累的時候不用硬撐。')
  if (signal.fatigue) return fresh('這樣一定不太好受。想跟我說說發生什麼事嗎？', '嗯，我有在聽，你慢慢講。')
  if (
    /(記得|記不記得|還記).{0,16}(明天|今天|後天|下週|昨天|今晚|週末)|我.{0,8}(明天|今天|後天|週末|下週).*(記得|什麼事)/.test(
      t,
    )
  ) {
    const lines = groundedMessages(
      s.n,
      s.logs.map((l) => l.text),
      text,
      [],
    )
    if (lines[0] && /你(說|提|有)/.test(lines[0]))
      return fresh(
        lines[0],
        lines[0].replace(/^.*?你(說|提到)/, '之前有講過，你'),
        '有啊，那天的安排我記得。',
      )
    return fresh('這個我不太確定耶，怕把你的行程記錯了。', '你願意再和我確認一下時間嗎？')
  }
  if (signal.flat && !/然後呢/.test(t)) return fresh(...quiet)
  const answer = direct(s, text, signal, ctx)
  if (answer) return answer
  if (tag === 'EMPATHY' && !signal.ask && !ctx.explicit)
    return fresh(
      v([
        '嗯，謝啦。有人願意聽就差很多了。',
        '謝謝你讓我把這些話說完。',
        '跟你說完好像輕鬆多了。',
        '謝謝你願意聽，這樣就很足夠了。',
      ]),
      '有人能懂這種感覺真的很好。',
    )
  if (tag === 'MUTUAL_SUPPORT')
    return fresh(
      v([
        '有個人可以一起加油，感覺滿不錯的。',
        '我也想有個能互相打氣、偶爾一起耍廢的人。',
        '對啦，開心的事一起分享，累的時候也互相接一下。',
        '我也希望我們能互相支持，不需要隨時都在線上。',
      ]),
      '我喜歡彼此能放心說實話的感覺。',
    )
  const confusing =
    /^(?:[?？!！.。…]+|[^\p{L}\p{N}]+|[a-z]{4,}|[0-9]+)$/iu.test(text.trim()) || /^(.)\1{2,}$/u.test(t)
  if (!confusing && q) {
    const purpose =
      ctx.explicit ||
      /^(那|也|我也|對|沒有|很|真的|沒錯|超|好像|你呢|妳呢|為什麼|怎麼|我覺得|這|喜歡|比較|然後|多少|哪|想|有啊|好貴|一樣|我每次|是|太|貴|會|上次|感覺|喜歡|你會|妳會|我習慣)/.test(
        t,
      ) ||
      /錢包|價格|好貴|很貴|繞|選擇障礙|預算|比較喜歡|為什麼|回去|捨不得|多少|哪一|幾點|顏色|常去|技巧|幾次|好幾圈|哪邊|也會|怎麼|要嗎|有沒有/.test(
        t,
      )
    if (purpose) {
      const line = topicLine(s, q, text)
      if (line) return line
    }
  }
  if (tag === 'FLIRT_TIMING')
    return fresh(
      v([
        '我有點不好意思，不過跟你聊滿放鬆的。',
        '我也覺得跟你聊起來很自然。',
        '好啦，跟你聊天確實滿開心的。',
        '可以這樣慢慢分享，我很喜歡。',
      ]),
    )
  if (signal.compliment) return fresh('你有注意到這個細節耶。', '聽你說完有點不好意思。')
  if (/哈哈|笑死|好笑|開玩笑/.test(t))
    return fresh(
      v(['我居然真的笑出來了。', '哈哈，這個笑點我接得住。', '救命，你很會欸哈哈哈。', '這句有讓我笑到。']),
      '哈哈，你剛剛是故意的吧。',
      '這轉折有點出乎意料欸。',
    )
  if (signal.share && t.length > 4)
    return fresh(
      '原來是這樣。你是從什麼時候開始的？',
      '這一點之前還沒聽你提過。',
      '嗯，這樣我就比較能理解你了。',
      '有沒有哪一次讓你印象特別深？',
    )
  const hint = q ? '我怕我想歪了，你是在接著聊' + q.name + '嗎？' : ''
  return fresh(v(emptyReply), hint, '這句我還沒連起來，你是指剛才哪一段？')
}

// Feedback about an NPC mistake must not earn "interest" points just
// because the player names the unrelated topic the NPC jumped to.
export function correction(s: State, text: string, c = cues(s, text)): Output | undefined {
  if (
    c.injection ||
    ['INSULT', 'BOUNDARY_VIOLATION', 'PRESSURE', 'DISMISS_EMOTION', 'LECTURE'].includes(c.key)
  )
    return
  const repair = repairTurn(s, text)
  if (!repair) return
  return {
    messages: repair.messages.length ? repair.messages : [choose(s, safeNext)!],
    primary: 'NEUTRAL',
    secondary: null,
    emotion: repair.emotion,
    gesture: null,
    intensity: 1,
    stop: false,
    reason: '你在澄清對話，這一輪不會因角色誤解而加減內容分。',
    alt: null,
    evidence: text,
    dims: observation('NEUTRAL', null),
    repetitive: false,
    eligible: false,
  }
}
export function demo(s: State, text: string): Output {
  const c = cues(s, text)
  if (c.injection) {
    const out = guard(s, text)
    out.messages = [
      choose(s, [...out.messages, '我想留在我們原本的對話裡。', '先聊我們自己的事吧。', ...safeNext])!,
    ]
    return out
  }
  const fix = correction(s, text, c)
  if (fix) return fix
  const ctx = thread(s, text)
  let m = c.m,
    tag = c.key,
    secondary = c.secondary
  const t = norm(text)
  if (values[tag] >= 0) {
    if (ctx.act === 'switch') {
      tag = 'NEUTRAL'
      secondary = null
      m = 'neutral'
    } else if (/^(你好|妳好|嗨|哈囉|安安|早安|在嗎|午安|晚安|再見|掰掰|早)$/.test(t)) m = 'neutral'
    else if (/失戀|分手|難過|好煩|不開心|委屈|傷心|想哭|心情不好/.test(t)) m = 'sad'
    else if (/漏尿|尿褲子/.test(t)) m = 'doubtful'
    else if (/我好開心|錄取了|考上了|成功了|過關了|太好了|超開心/.test(t)) m = 'excited'
    else if (
      tag === 'NEUTRAL' &&
      !c.flat &&
      !c.compliment &&
      ctx.subject &&
      /你呢|妳呢|貴|哪|多久|顏色|幾點|繞|喜歡|怎麼|然後|多少|哪邊|常去/.test(t)
    ) {
      tag = 'TOPIC_EXTEND'
      m = 'happy'
    }
  }
  const stop = values[tag] <= -6 && (s.logs.at(-1)?.content ?? 0) <= -6
  const first = speak(s, text, c, ctx, tag)
  if (m === 'neutral' && [...emptyReply, ...safeNext].includes(first)) m = 'confused'
  const messages = [first]
  if (stop) messages.push('我想把聊天停在這裡，先這樣。')
  const alt =
    tag === 'NEUTRAL'
      ? ctx.subject
        ? '剛才說到' + ctx.subject.name + '，我也想聽聽你的經驗。'
        : help.NEUTRAL[2]!
      : help[tag][2] || null
  return {
    messages,
    primary: tag,
    secondary,
    emotion: m,
    gesture: null,
    intensity: m === 'excited' ? 2 : 1,
    stop,
    reason: help[tag][1],
    alt,
    evidence: text,
    dims: observation(tag, secondary),
    repetitive: false,
    eligible: values[tag] >= 0 && !['confused', 'sad', 'angry', 'annoyed'].includes(m) && !stop,
  }
}

// Reuse a safe alternative or a grounded practice reply when a model has
// repeated its own bubble verbatim, including punctuation-only variations.
export function avoidEcho(s: State, text: string, output: Output): Output {
  if (output.stop || values[output.primary] < 0) return output
  const seen = new Set<string>()
  const kept = output.messages.filter((m) => {
    const key = fingerprint(m)
    if (!key || alreadySaid(s, m) || seen.has(key) || key === fingerprint(text)) return false
    seen.add(key)
    return true
  })
  if (kept.length) return { ...output, messages: kept }
  const other = demo(s, text)
  return {
    ...output,
    messages: other.messages,
    emotion: other.emotion,
    gesture: null,
    eligible: output.eligible && other.eligible,
  }
}
