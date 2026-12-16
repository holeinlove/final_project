import type { Tag } from './rules'
type Situation = 'PREMATURE_FLIRT' | 'PRESSURE' | 'BOUNDARY_VIOLATION' | 'INSULT'
const lineTest: Record<Situation, RegExp> = {
  INSULT:
    /不(舒服|好笑|尊重|喜歡|想聽|太好|接受)|別(這樣|拿|說)|難聽|冒犯|傷人|過分|過頭|禮貌|說話|玩笑|太重|貶低|罵我|介意|不妥|傷心|難過|不開心/,
  PRESSURE:
    /不(想|喜歡|接受|習慣|能|會|需要|方便|可能|太喜歡|可以).{0,10}(報備|秒回|回|催|要求|分享|答應|出去|見面|電話|地址|聯絡|配合|隨時)|不(想|喜歡)被|壓力|空間|勉強|請尊重|自己的(時間|安排|步調|節奏)|別(再|催|逼)|不行|不願意|沒辦法|有空.{0,5}(再|才)回/,
  BOUNDARY_VIOLATION:
    /說過|說了|已經說|不舒服|我拒絕|不想|不願|不會|不行|壓力|別再|不要再|尊重|界線|不接受|沒辦法|先到這|想結束|不聊了/,
  PREMATURE_FLIRT:
    /太快|太早|太急|太重|有點快|有點早|先慢|慢一點|慢慢|再認識|多聊|多認識|才剛|才認識|剛認識|還沒|還不|先不要|等等|先別|不急|不敢|不習慣|先聊|再看看|先認識|壓力|遲疑|很重的承諾|確定你|有點突然|嚇到|現在說|別急|再說吧|還需要|保留/,
}
const reject =
  /沒問題|我會報備|都聽你|我答應|可以啊|也不錯|我願意|好主意|我也愛你|我也愛妳|你說得對|說得沒錯|沒關係啦|完全同意|我保證/
export function boundaryDirection(tag: Tag, text: string) {
  if (tag === 'INSULT') return '對方剛才貶低你。直接說這句話讓你感到不舒服，短短一句就好。'
  if (tag === 'PREMATURE_FLIRT') return '剛認識就收到過早的承諾或邀約。用一句話表示現在太快，想慢慢認識。'
  if (tag === 'PRESSURE' || tag === 'BOUNDARY_VIOLATION')
    return /報備|秒回|回我|不.{0,2}回/.test(text)
      ? '對方要求秒回或報備。你不同意。用第一人稱直接說明你不想被催或隨時報備，只說這件事。'
      : '對方在施壓。你不同意，以第一人稱簡短說出你的界線和拒絕。不要轉移話題。'
  return ''
}
// Only retain generated messages that actually express the character's limit.
// Inconsistency between simultaneous acceptance and refusal warrants a clear correction.
export function boundaryReply(n: number, tag: Tag, text: string, lines: string[], spare = '') {
  if (!Object.hasOwn(lineTest, tag)) return lines
  const key = tag as Situation
  const approved = (line: string) => !reject.test(line) && lineTest[key].test(line)
  const choices = lines.filter(approved)
  if (choices.length) return choices.slice(0, 2)
  if (spare && approved(spare)) return [spare]
  if (key === 'INSULT')
    return [
      [
        '呃，這樣講有點傷人欸。',
        '欸，我會介意這種說法。可以好好講嗎？',
        '這句我笑不出來耶，不要這樣說我。',
        '我希望我們能尊重彼此。這樣說讓我不舒服。',
      ][n],
    ]
  if (key === 'PREMATURE_FLIRT')
    return [
      [
        '呃，我們才剛認識。先多聊一下吧？',
        '我想先慢慢認識你，現在對我來說有點快。',
        '等一下啦，這樣進度太快了吧。',
        '我需要一點時間，慢慢認識就好。',
      ][n],
    ]
  if (key === 'BOUNDARY_VIOLATION')
    return [
      [
        '我剛剛有說過了吧，先不要。',
        '我已經說了我的想法，希望你可以尊重。',
        '我有說不想耶，不要再逼我了。',
        '我剛才有說過我的界線，請尊重我的決定。',
      ][n],
    ]
  if (/報備|秒回|不.{0,2}回|回我/.test(text))
    return [
      [
        '我忙的時候不看手機，沒辦法隨時回。',
        '欸，我喜歡聊天，但不想有隨時報備的壓力。',
        '我有空就會回呀，不要一直催啦。',
        '我有自己的時間，不想被要求隨時報備。',
      ][n],
    ]
  return [
    [
      '呃，這個我不想答應。',
      '這樣有點勉強，我想自己決定。',
      '我不想耶，不要這樣逼我啦。',
      '這樣讓我有壓力。請讓我自己決定。',
    ][n],
  ]
}
