import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooseReply } from '../server/lib/provider'
test('Generate once and filter echoes without discarding useful follow-ups', () => {
  const old = ['嗯，我這個人就是下班直接回家打電動，連泡麵都省了']
  const player = '我今天忙到很晚，聽音樂才放鬆下來。你都怎麼充電？'
  const alt = '我睡前會找本漫畫翻兩頁。'
  assert.deepEqual(chooseReply(['下班直接回家打電動，連泡麵都省了。'], alt, player, old), [alt])
  assert.deepEqual(chooseReply([player, '最近在聽哪一張？'], alt, player, old), ['最近在聽哪一張？'])
  assert.deepEqual(chooseReply(['我用相機拍照。', '我用相機拍照！'], alt, player, old), ['我用相機拍照。'])
  assert.deepEqual(chooseReply(['我記得你明天去面試。'], alt, '還記得嗎？', ['明天公司面試，我有點緊張。']), [
    '我記得你明天去面試。',
  ])
})
