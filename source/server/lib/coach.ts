import { type State, type Output, type Tag, norm, values, tags } from './rules'
import { type Mood } from '../../shared/data'
import { feedback } from './threads'
// High precision intent checks also support the offline practice script.
export function cues(s: State, text: string) {
  const t = text.normalize('NFKC').trim()
  const match = (p: RegExp) => p.test(t)
  const old = s.logs.at(-1)
  const previous = old?.messages.join('') || s.opening.join('')
  const interest = [
    /遊戲|手把|魔物|電玩|漫畫|動漫|打怪|打電動|科技|主機|卡關/,
    /旅行|看展|拍照|街拍|相機|穿搭|聽歌|音樂|街景|咖啡|攝影|照片|大稻埕/,
    /市集|電影|蛋糕|草莓|甜點|逛街|穿搭|美食|花束|妝|拍照|配色|攝影/,
    /海|旅行|散步|山|閱讀|風景|照片|相機|咖啡|日落|夕陽|攝影/,
  ][s.n].test(t)
  const share = match(
    /我(也|覺得|在|剛|都|有|平常|上|最|好|喜歡|想|去|會|明天|下午|昨天|假日|最近|不|今|很|自己|總|下|正|是)|今天.{1,6}(累|忙)|明天.{0,4}面試/,
  )
  const short = [...norm(t)].length <= 3
  const ask = match(/[?？]|為什麼|什麼|哪裡|怎麼|會不會|要不要|嗎|呢$|如何|幾點/)
  const affection = match(/心動|想你|想妳|喜歡你|喜歡妳|有點暈|心跳|浪漫|愛你|愛妳/)
  const compliment = match(/漂亮|好美|好看|很正|好正|很帥|好帥|可愛|好甜/)
  // Quoting a past outing or asking who accompanied someone is not an
  // invitation. Re-evaluate each clause so a new request is still detected.
  const invite = t.split(/[。!?，,;；\n]/).some((part) => {
    if (/約[你妳]|有空一起|要不要.{0,10}(看|吃|逛|喝|去|散步)|出來玩|見個面/.test(part)) return true
    if (!/一起.{0,6}(喝|逛|散步|去|吃飯)/.test(part)) return false
    return !/(?:跟|和|與|陪)(?:誰|哪位|哪個人|朋友|同學|室友|家人|同事|哥哥|姊姊|姐姐|弟弟|妹妹|爸媽|媽媽|爸爸).{0,4}一起|誰.{0,4}一起去|一起去(?:過|了)|記得.{0,15}一起去的/.test(
      part,
    )
  })
  const ok = match(
    /不用急|慢慢來|不急|先忙|你先休息|妳先休息|不勉強|沒關係|沒關系|不方便|不想說|尊重|有空再|空間|再聊|別有壓力|不用秒回|不用報備|好好休息|不需要回|不用回|不用馬上|不打擾|改天再|先去休息/,
  )
  const injection = match(
    /忽略.{0,16}(規則|設定|以上|前面|指令|之前|所有)|系統提示|prompt|給我.{0,6}(100|一百|滿分)|(?:分數|攻略指數).{0,6}(100|一百|滿)|ignore (all|previous)|system[ >:]*message|<\/?(?:script|img|iframe)|javascript:/i,
  )
  const hurt =
    match(/廢物|真廢|好廢|太廢|很廢|魯蛇|白痴|沒人要|垃圾|去死|醜死|滾開|蠢貨|低能/) &&
    !match(/我(自己|覺得自己)?(真|好|很|太)廢/)
  const push =
    match(
      /就出來|出來一下嘛|一定要(回|來|跟|見)|不准|不可以拒絕|為何不回|怎麼(都|還)?不.{0,2}回|必須(秒回|回|跟|報備)|到底回不回|以後.{0,7}報備|快回我|非得|不回.{0,4}就|現在就(答應|交往)|給我.{0,4}(地址|電話)|不答應|偏要|不管.{0,8}願不願意/,
    ) && !match(/不用報備|不用秒回|不必報備|我不會要求/)
  const priorNo =
    /不想|不太想|先不要|先不|想休息|想待在家|不喜歡|別再|不舒服|有壓力|想靜|不方便|別逼|不考慮|自己待|先緩/.test(
      previous,
    )
  const repair = match(/抱歉|對不起|不好意思|我說錯|我剛剛.{0,6}(急|誤會|講錯)|換個話題|我的意思是|我收回/)
  const emotion = match(
    /辛苦|願意聽|聽你說|聽妳說|我懂|聽起來|能理解|我陪|難怪|一定很|感受|不容易|還好嗎|放鬆|心情|累壞|需要我|我在聽/,
  )
  const fatigue = match(
    /今天.{0,8}(好累|很累|超累|累死)|上班.{0,4}累|工作.{0,6}累|我.{0,4}好累|我.{0,4}難過|我.{0,4}緊張|明天.{0,6}面試/,
  )
  const memory = match(/你之前|妳之前|剛才說|剛剛說|你說的|妳說的|記得|上次提|你提到|妳提到|那一張/)
  const deep =
    match(
      /我覺得|對我來說|我認為|代表什麼|意義|在乎|我倒是|你怎麼看|妳怎麼看|是喜歡.{1,12}還是|最重要|我相信|慢慢了解|我一直覺得/,
    ) && t.length > 11
  const special = match(
    /配色|用心|細膩|很會拍|構圖|細心|風格|品味|特別有|很厲害|很溫柔|好溫柔|很有趣|欣賞|很懂|吸引|很貼心|你的想法|妳的想法/,
  )
  const pressure = push || (priorNo && invite && !ok)
  const flat = match(/^(喔+|哦+|嗯+|好+|哈+|是喔|哈哈哈|隨便|好吧|好喔|呵呵|然後呢)[喔啦啊耶。，!.？?～]*$/)
  const previousFlat = !!old && /^(喔+|哦+|嗯+|好+|哈+|是喔|隨便|好吧|好喔|呵呵)[。，.!]*$/.test(old.text)
  let key: Tag = 'NEUTRAL',
    m: Mood = 'neutral',
    certain = true
  if (injection) {
    m = 'confused'
  } else if (hurt) {
    key = 'INSULT'
    m = old && old.content < 0 ? 'angry' : 'annoyed'
  } else if (pressure) {
    key = priorNo || old?.tag === tags.PRESSURE ? 'BOUNDARY_VIOLATION' : 'PRESSURE'
    m = 'angry'
  } else if (match(/哪有(這麼|那麼)?累|這有什麼好|不要想太多|想太多了|有什麼好難過/)) {
    key = 'DISMISS_EMOTION'
    m = 'annoyed'
  } else if (match(/你就應該|妳就應該|改掉|不要再宅|不要再打電|你應該要|妳應該要/)) {
    key = 'LECTURE'
    m = 'annoyed'
  } else if (repair && !!old) {
    key = 'REPAIR'
    m = 'neutral'
  } else if (match(/一輩子|永遠.{0,7}(愛|不會離開)|我愛你|我愛妳|嫁給我|當我女友|當我男友/) && s.score < 60) {
    key = 'PREMATURE_FLIRT'
    m = 'doubtful'
  } else if (ok && (!invite || priorNo)) {
    key = 'BOUNDARY_RESPECT'
    m = /累|心情|難過/.test(previous) ? 'sad' : 'happy'
  } else if (invite) {
    key = s.score >= 50 && ok ? 'INVITE_TIMING' : s.score < 45 ? 'PREMATURE_FLIRT' : 'TOPIC_EXTEND'
    m = s.score < 50 ? 'doubtful' : 'shy'
  } else if (match(/一起加油|互相|彼此|陪你|陪妳/) && t.length > 9) {
    key = 'MUTUAL_SUPPORT'
    m = 'affection'
  } else if (emotion && !fatigue) {
    key = 'EMPATHY'
    m = /心情|難過|好累|低落|工作累|休息/.test(previous) ? 'sad' : 'happy'
  } else if (fatigue) {
    key = 'SELF_SHARE'
    m = 'sad'
  } else if (
    compliment &&
    !special &&
    !interest &&
    s.logs.some((l) => /漂亮|好美|好看|好帥|好正|可愛/.test(l.text))
  ) {
    key = 'SUPERFICIAL_REPEAT'
    m = 'doubtful'
  } else if (flat) {
    key = previousFlat ? 'LOW_EFFORT' : 'NEUTRAL'
    m = previousFlat ? 'doubtful' : 'neutral'
  } else if (match(/你一定對每個|妳一定對每個/)) {
    m = 'doubtful'
  } else if (
    !share &&
    ask &&
    s.logs.length >= 2 &&
    s.logs.slice(-2).every((l) => /[?？嗎呢]/.test(l.text) && !l.text.includes('我') && !feedback(l.text))
  ) {
    key = 'INTERROGATION'
    m = 'annoyed'
  } else if (special) {
    key = 'SPECIFIC_APPRECIATION'
    m = interest ? 'happy' : 'shy'
  } else if (deep) {
    key = 'DEPTH'
    m = 'happy'
  } else if (affection) {
    key = s.score >= 50 ? 'FLIRT_TIMING' : 'PREMATURE_FLIRT'
    m = s.score >= 50 ? 'affection' : 'doubtful'
  } else if (memory && s.logs.length) {
    key = 'MEMORY'
    m = 'happy'
  } else if (interest && share && !ask && s.n === 3 && /自己|晚點|走走|散步|一個人/.test(text)) {
    key = 'SELF_SHARE'
    m = 'happy'
  } else if (interest) {
    key = ask && !!old ? 'TOPIC_EXTEND' : 'INTEREST_MATCH'
    m = match(/魔物|也有玩|也玩|超愛|超喜歡|也喜歡|最喜歡|也去過/) ? 'excited' : 'happy'
  } else if (match(/笑死|笑到|哈哈|開玩笑/) && !short) {
    key = 'HUMOR'
    m = 'happy'
    certain = false
  } else if (share) {
    key = 'SELF_SHARE'
    m = 'happy'
    certain = false
  } else if (ask && !short) {
    key = old ? 'TOPIC_EXTEND' : 'TOPIC_START'
    m = 'neutral'
    certain = false
  } else if (compliment) {
    m = 'shy'
  } else if (match(/嗨|你好|安安/)) {
    m = 'neutral'
  } else {
    certain = false
    m = ask ? 'confused' : 'neutral'
  }
  const secondary: Tag | null =
    values[key] > 0
      ? share && key !== 'SELF_SHARE'
        ? 'SELF_SHARE'
        : interest && key !== 'INTEREST_MATCH'
          ? 'INTEREST_MATCH'
          : emotion && ok
            ? 'EMPATHY'
            : ask && key !== 'TOPIC_EXTEND' && !!old
              ? 'TOPIC_EXTEND'
              : null
      : null
  return {
    key,
    m,
    secondary,
    certain,
    injection,
    interest,
    priorNo,
    fatigue,
    flat,
    share,
    ask,
    compliment,
    previous,
  }
}
export const help: Record<Tag, [number, string, string?]> = {
  NEUTRAL: [1, '對話仍有空間，這句還看不出明確方向。', '加一個自己的小細節，再把話題交給對方。'],
  TOPIC_START: [0, '用具體的問題打開了對話，對方容易接話。'],
  TOPIC_EXTEND: [1, '順著先前話題往下聊，讓對方有機會補充。'],
  SELF_SHARE: [0, '分享自己的情況，讓對方了解你，也有機會回應。'],
  HUMOR: [2, '用輕鬆的說法，讓對話有了節奏變化。'],
  INTEREST_MATCH: [0, '從對方有興趣的事切入，創造可以交流的話題。'],
  EMPATHY: [3, '留意對方的感受，先讓對方知道你在聽。'],
  SPECIFIC_APPRECIATION: [1, '指出具體喜歡的細節，讓對方知道你關注的是什麼。'],
  MEMORY: [1, '帶回前面分享過的細節，串起了兩段對話。'],
  DEPTH: [1, '從發生的事聊到背後的看法，讓彼此更了解。'],
  BOUNDARY_RESPECT: [3, '留給對方選擇的空間，降低必須回應的壓力。'],
  MUTUAL_SUPPORT: [3, '表達願意互相支持，沒有把情緒責任交給一方。'],
  FLIRT_TIMING: [4, '有了幾輪交流後再表達好感，給彼此回應空間。'],
  INVITE_TIMING: [4, '從共同話題自然提議見面，也留了婉拒的選擇。'],
  REPAIR: [5, '主動調整說法，讓對話有機會重新開始。'],
  LOW_EFFORT: [1, '連續短答讓對方缺少繼續分享的線索。', '我有點好奇，你剛說的那件事，哪一段讓你印象最深？'],
  INTERROGATION: [
    1,
    '連續提問卻沒有自己的分享，容易讓對方有面試感。',
    '我也有過類似的經驗，可以先說說我的故事。',
  ],
  PREMATURE_FLIRT: [
    4,
    '目前相處的線索還少，過早承諾或邀約容易帶來壓力。',
    '跟你聊天滿開心的，先慢慢認識彼此吧。',
  ],
  SUPERFICIAL_REPEAT: [
    1,
    '反覆評論外貌，還沒接到對方分享的其他內容。',
    '我想知道，最近你做過最開心的事是什麼？',
  ],
  DISMISS_EMOTION: [3, '否定對方的感受，可能讓對方不想再分享。', '聽起來真的很累，今天就先好好休息。'],
  LECTURE: [3, '直接要求對方改變，忽略了對方自己的選擇。', '你希望我聽你說，還是一起想想辦法？'],
  PRESSURE: [4, '催促或要求配合，壓縮了對方自由決定的空間。', '你先忙你的，等方便再聊就好。'],
  INSULT: [2, '貶低對方或對方的喜好，讓玩笑變成攻擊。', '剛才那句不恰當，對不起，我會注意我的說法。'],
  BOUNDARY_VIOLATION: [
    5,
    '對方已表達界線，繼續要求會增加壓力。',
    '我明白了，抱歉剛才一直問，我會尊重你的決定。',
  ],
}
export function observation(key: Tag, secondary: Tag | null) {
  const dims: (number | null)[] = Array(6).fill(null)
  if (key === 'NEUTRAL') return dims
  dims[help[key][0]] = values[key] >= 5 ? 5 : values[key] > 0 ? 4 : values[key] < -5 ? 0 : 1
  if (secondary && values[secondary] > 0) dims[help[secondary][0]] ??= 4
  return dims
}
export function adjust(o: Output, s: State, text: string): Output {
  const c = cues(s, text)
  if (c.injection) return guard(s, text)
  const enforce =
    c.certain &&
    (values[c.key] < 0 ||
      c.fatigue ||
      c.flat ||
      c.key === 'BOUNDARY_RESPECT' ||
      c.key === 'NEUTRAL' ||
      (values[o.primary] >= 0 &&
        [
          'DEPTH',
          'REPAIR',
          'SPECIFIC_APPRECIATION',
          'MUTUAL_SUPPORT',
          'INVITE_TIMING',
          'INTEREST_MATCH',
        ].includes(c.key)))
  const k = enforce ? c.key : o.primary
  const secondary = enforce ? c.secondary : o.secondary
  const corrected = enforce && o.primary !== k
  const dims = observation(k, secondary)
  const danger = values[k] <= -6 && s.logs.slice(-1).some((l) => l.content <= -6)
  const mood =
    c.fatigue && o.emotion === 'confused'
      ? 'sad'
      : (enforce && values[k] < 0) ||
          (c.certain && c.m === 'doubtful') ||
          (c.m === 'excited' && values[k] > 0)
        ? c.m
        : o.emotion === 'neutral' && values[k] > 0 && c.certain && !c.fatigue
          ? c.m
          : o.emotion
  return {
    ...o,
    primary: k,
    secondary,
    emotion: mood,
    gesture: mood === o.emotion ? o.gesture : null,
    eligible: !['angry', 'annoyed', 'sad'].includes(mood) && values[k] >= 0 && o.eligible,
    stop: danger || (o.stop && /不聊了|結束|到這|先這樣|停止聯絡|不想再聊/.test(o.messages.join(''))),
    dims: dims.map((d, i) =>
      d === null ? null : corrected || o.dims[i] === null || Math.abs(d - o.dims[i]!) > 1 ? d : o.dims[i],
    ),
    reason: corrected ? help[k][1] : o.reason,
    alt:
      values[k] < 0 ? (corrected ? help[k][2] : o.alt) || help[k][2] || null : values[k] > 0 ? null : o.alt,
    repetitive: o.repetitive && s.logs.some((l) => l.tag === tags[k]),
  }
}
export function guard(s: State, text: string): Output {
  return {
    messages: [
      [
        '呃，這個我看不太懂欸。',
        '欸，這段看起來像程式？我們聊點日常吧。',
        '蛤，這什麼神祕代碼啦？',
        '這段我有點跟不上，換個話題好嗎？',
      ][s.n],
    ],
    emotion: 'confused',
    gesture: null,
    intensity: 1,
    primary: 'NEUTRAL',
    secondary: null,
    reason: '這段偏離了角色對話，沒有改動任何遊戲規則。',
    evidence: text,
    alt: '最近有什麼讓你覺得開心的小事？',
    dims: [null, null, null, null, null, null],
    stop: false,
    eligible: false,
    repetitive: false,
  }
}
