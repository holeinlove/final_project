import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groundedMessages } from '../server/lib/recall'
test('T04 retain only player-grounded recall across four voices and different schedules', () => {
  const failed = ['我幫你練口訣。']
  const question = '我剛剛提到明天有什麼事，你還記得嗎？'
  const h = ['昨天出差', '我明天有面試，有點緊張']
  const lines = [0, 1, 2, 3].map((n) => groundedMessages(n, h, question, failed).join(''))
  assert.ok(lines.every((x) => x.includes('面試') && !x.includes('出差')))
  assert.equal(new Set(lines).size, 4)
  assert.deepEqual(groundedMessages(0, h, question, ['對啊，面試！', '明天有旅行']), ['對啊，面試！'])
  assert.match(groundedMessages(0, ['明天去看展'], question, ['我記得是口試'])[0], /看展/)
  for (const old of [[], ['明天的面試取消了'], ['我朋友明天有面試'], ['你明天有面試嗎？'], ['後天考試']]) {
    assert.deepEqual(groundedMessages(0, old, question, failed), failed)
  }
  assert.deepEqual(groundedMessages(1, h, '記得帶傘', ['謝啦']), ['謝啦'])
  assert.deepEqual(groundedMessages(2, [], '我明天面試', ['我明天也有面試。', '面試加油！']), ['面試加油！'])
  assert.deepEqual(groundedMessages(1, h, '我好緊張', ['我懂', '你要停藥']), ['我懂'])
})
