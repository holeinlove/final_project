export const cast = [
  {
    name: '陳宇哲',
    age: 27,
    sex: '男',
    job: '韌體工程師',
    mbti: 'INTP',
    difficulty: 4,
    color: '#344A66',
    tint: '#E6EFFB',
    hobbies: ['電玩', '漫畫', '科技', '宅在家'],
    intro: '每天不是上班就是回家打電動，偶爾看看漫畫。不太會聊天，但熟了之後應該還行吧哈哈。',
    posts: [
      ['夜間連線', '最後一場，真的。', 'game'],
      ['書櫃一角', '限定封面終於補齊了。', 'book'],
      ['下班路上', '今天比樓下的貓早到家。', 'city'],
    ],
  },
  {
    name: '林子翔',
    age: 26,
    sex: '男',
    job: '品牌行銷企劃',
    mbti: 'ENFP',
    difficulty: 4,
    color: '#58663a',
    tint: '#edf1dc',
    hobbies: ['穿搭', '攝影', '旅行', '音樂', '咖啡', '看展'],
    intro:
      '喜歡沒有特別安排的旅行，也喜歡有計畫地浪費一整個下午。平常看看展、拍拍照、聽音樂，希望認識頻率相近的人。',
    posts: [
      ['大稻埕', '繞個遠路，剛好遇到這道光。', 'city'],
      ['巷口小店', '這間的手沖值得再來。', 'coffee'],
      ['週末選曲', '把公車窗外的街景配上爵士。', 'record'],
    ],
  },
  {
    name: '許芷晴',
    age: 25,
    sex: '女',
    job: '社群行銷',
    mbti: 'ESFP',
    difficulty: 5,
    color: '#ac4565',
    tint: '#ffeaee',
    hobbies: ['電影', '美食', '美妝', '市集', '攝影', '穿搭'],
    intro:
      '喜歡把平凡的日子過得漂亮一點。假日不是在找好吃的，就是在找好拍的地方。希望你有自己的生活，也能把聊天變有趣。',
    posts: [
      ['週末市集', '今天穿搭就從這束粉色開始！', 'flower'],
      ['甜點筆記', '留給草莓蛋糕的是另一個胃。', 'cake'],
      ['午夜場', '片尾曲都播完了還捨不得走。', 'film'],
    ],
  },
  {
    name: '沈若曦',
    age: 27,
    sex: '女',
    job: 'UI/UX 設計師',
    mbti: 'INFJ',
    difficulty: 4,
    color: '#467762',
    tint: '#e2f1e9',
    hobbies: ['風景攝影', '看海', '旅行', '散步', '咖啡', '閱讀'],
    intro:
      '喜歡到處走走，拍下生活中不經意的風景。一個人旅行很自在，但如果有人可以一起分享沿途的風景，好像也很不錯。',
    posts: [
      ['北海岸', '等到太陽快掉進海裡才捨得回家。', 'sea'],
      ['山徑散步', '今天把通知關了兩小時。', 'mountain'],
      ['週日午後', '翻了幾頁書，咖啡就涼了。', 'coffee'],
    ],
  },
]
export const emotions = [
  'neutral',
  'happy',
  'excited',
  'shy',
  'affection',
  'confused',
  'sad',
  'doubtful',
  'annoyed',
  'angry',
] as const
export type Mood = (typeof emotions)[number]
export const names: Record<Mood, string> = {
  neutral: '平靜',
  happy: '開心',
  excited: '興奮',
  shy: '害羞',
  affection: '心動',
  confused: '疑惑',
  sad: '低落',
  doubtful: '遲疑',
  annoyed: '不耐',
  angry: '不滿',
}
export const gestures = [
  'idle',
  'nod',
  'smile',
  'laugh',
  'lean_forward',
  'lean_back',
  'adjust_glasses',
  'scratch_neck',
  'look_away',
  'tilt_head',
  'think',
  'cover_mouth',
  'brush_hair',
  'show_camera',
  'lower_gaze',
  'stop_hand',
] as const
export const actions: Record<Mood, string[]> = {
  neutral: ['adjust_glasses', 'idle', 'brush_hair', 'smile'],
  happy: ['nod', 'laugh', 'laugh', 'nod'],
  excited: ['lean_forward', 'show_camera', 'laugh', 'show_camera'],
  shy: ['scratch_neck', 'scratch_neck', 'cover_mouth', 'brush_hair'],
  affection: ['smile', 'smile', 'smile', 'lean_forward'],
  confused: ['adjust_glasses', 'tilt_head', 'tilt_head', 'tilt_head'],
  sad: ['lower_gaze', 'lower_gaze', 'lower_gaze', 'lower_gaze'],
  doubtful: ['look_away', 'think', 'look_away', 'think'],
  annoyed: ['look_away', 'lean_back', 'look_away', 'lean_back'],
  angry: ['lower_gaze', 'stop_hand', 'stop_hand', 'stop_hand'],
}
export const poseNames: Record<Mood, string[]> = {
  neutral: ['看手機、推眼鏡', '單手看手機', '撥開瀏海', '捧咖啡微笑'],
  happy: ['含笑點頭', '笑著晃肩', '瞇眼笑、晃肩', '彎眼點頭'],
  excited: ['前傾、抬手', '舉起相機', '雙手收近、輕跳', '分享相機裡的風景'],
  shy: ['摸後頸、移開視線', '搔頭避開視線', '掩嘴側頭', '撥髮低頭'],
  affection: ['收起手把、抬眼', '放下相機微笑', '真誠地微笑', '放鬆肩膀、前傾'],
  confused: ['歪頭推眼鏡', '挑眉歪頭', '眨眼、微張嘴', '歪頭蹙眉'],
  sad: ['垂眼沉肩', '收起笑容垂眼', '低頭抿嘴', '雙手捧杯'],
  doubtful: ['側看、垂手', '托下巴思考', '挑眉、收攏手臂', '托腮停頓'],
  annoyed: ['皺眉移開視線', '收起笑容站直', '皺眉側眼', '皺眉後退'],
  angry: ['緊皺眉頭、放低手機', '嚴肅抬掌', '蹙眉示意停下', '抬手表達界線'],
}
export function pose(n: number, m: Mood, g?: string | null) {
  const others =
    m === 'happy' && n === 1
      ? ['think', 'smile']
      : m === 'annoyed' && n === 3
        ? ['stop_hand']
        : m === 'doubtful'
          ? ['tilt_head']
          : m === 'happy'
            ? ['smile']
            : m === 'sad'
              ? ['lower_gaze']
              : []
  return g && others.includes(g) ? g : actions[m][n]
}
export const skillNames = ['話題開發', '話題延伸', '幽默趣味', '情緒交流', '曖昧與邀約時機', '聊天應變']
export type Player = {
  nickname: string
  adult: boolean
  prefer: '男' | '女' | '皆可'
  hobbies: string[]
  job: string
  style: string
}
export type Mode = 'demo' | 'live'
export type Options = { seconds: 0 | 30 | 60; force: boolean }
export type Change = {
  modelId?: string
  responseSource?: 'AI' | '界線保護' | '記憶校對' | '對話修正'
  score: number
  delta: number
  content: number
  event: number
  turn: number
  text: string
  messages: string[]
  reason: string
  tag: string
  alt: string | null
  evidence: string
  dims: (number | null)[]
  emotion: Mood
  gesture: string
  intensity: number
  eventName: string
}
export type End = 'win' | 'zero' | 'limit' | 'time' | 'left' | 'npc' | ''
export const endings: Record<End, string> = {
  win: '挑戰成功',
  zero: '攻略指數歸零',
  limit: '回合用完',
  time: '時間到了',
  left: '主動結束',
  npc: '對方決定結束聊天',
  '': '聊天中',
}
export type PublicState = {
  token: string
  score: number
  turn: number
  event: boolean
  opening: string[]
  finish: End
  reply?: Pick<
    Change,
    'messages' | 'emotion' | 'gesture' | 'intensity' | 'delta' | 'event' | 'responseSource' | 'modelId'
  >
  story?: string
}
export type Report = {
  score: number
  logs: Change[]
  finish: End
  extra: number
  turn: number
  opening: string[]
}
export const game = { start: 35, win: 80, max: 12, ms: 600000 }
export const signed = (x: number) => (x > 0 ? '+' : '') + x
export function dimensions(logs: Change[]) {
  return skillNames.map((name, i) => {
    const a = logs.flatMap((l) => (l.dims[i] === null ? [] : [l.dims[i] as number]))
    return {
      name,
      count: a.length,
      value: a.length ? Math.round((a.reduce((s, x) => s + x, 0) * 20) / a.length) : null,
    }
  })
}
export function shuffle(pref: Player['prefer'], last = -1) {
  const a = cast.map((_, i) => i).filter((i) => pref === '皆可' || cast[i].sex === pref)
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  if (a[0] === last) a.push(a.shift()!)
  return a
}
