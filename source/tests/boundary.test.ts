import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boundaryReply, boundaryDirection } from '../server/lib/boundary'
test('T05 generated replies must not accept and reject the same demand', () => {
  for (const n of [0, 1, 2, 3]) {
    const push = '你怎麼都不秒回？以後要先跟我報備'
    assert.match(boundaryDirection('PRESSURE', push), /報備/)
    const alternative = '我不想被要求報備。'
    const wrong = ['我覺得這樣也不錯啊。', '我會報備。', '你先忙你的。']
    assert.deepEqual(boundaryReply(n, 'PRESSURE', push, wrong, alternative), [alternative])
    assert.deepEqual(boundaryReply(n, 'PRESSURE', push, [...wrong, alternative]), [alternative])
    assert.ok(!boundaryReply(n, 'PRESSURE', push, wrong).some((s) => wrong.includes(s)))
    assert.deepEqual(boundaryReply(n, 'PREMATURE_FLIRT', '我保證一輩子', ['我想先慢慢認識你。']), [
      '我想先慢慢認識你。',
    ])
    assert.deepEqual(boundaryReply(n, 'INTEREST_MATCH', '喜歡海邊嗎？', ['喜歡啊']), ['喜歡啊'])
  }
})
