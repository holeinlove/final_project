// The hosted game uses the same verified practice state machine, with an
// explicit model selected before play. A failed inference never spends a turn.
import { ApiIssue, request as run, serviceInfo as offline } from './transport'
import { currentModel, hosted, infer, isWeb } from './engine'
import { converse } from '../server/lib/dialogue'
import type { TurnStream } from '../shared/bubbles'
export { ApiIssue }
export async function serviceInfo() {
  return isWeb ? { available: true, model: '', provider: 'web' } : offline()
}
let cloud = false
let previousRequest = ''
let deviceAttempts = 0
export async function request<T>(payload: object, stream?: TurnStream): Promise<T> {
  if ('op' in payload && payload.op === 'start' && 'mode' in payload) {
    previousRequest = ''
    deviceAttempts = 0
    cloud = payload.mode === 'live' && !!currentModel()?.destination
    if (payload.mode === 'live' && !currentModel()) throw new ApiIssue('請先選擇聊天模型。', 410, 0)
  }
  if (cloud) return hosted<T>(payload, stream)
  try {
    return await run<T>(
      payload,
      currentModel()
        ? async (s, text, elapsed) => {
            const id = 'id' in payload ? String(payload.id) : ''
            if (previousRequest !== id) {
              deviceAttempts = 0
              previousRequest = id
            }
            const end = Date.now() + 20000
            const attempt = () =>
              converse(s, text, elapsed, async (messages) => {
                if (++deviceAttempts > 2) throw new ApiIssue('目前無法產生新的回覆。可結算這一局。', 422, 0)
                if (deviceAttempts === 2)
                  messages[0] = {
                    ...messages[0],
                    content:
                      messages[0].content +
                      '\\n請仔細讀玩家最後一句，換一種具體的說法，結尾不要重複之前問過的問題。',
                  }
                return infer(messages, Math.max(1, end - Date.now()))
              })
            try {
              return await attempt()
            } catch (e) {
              if (
                e instanceof Error &&
                e.message === 'duplicate' &&
                deviceAttempts === 1 &&
                end - Date.now() > 3000
              ) {
                try {
                  return await attempt()
                } catch {
                  throw new ApiIssue('兩次生成都沒有新的有效回覆。可結算本局或另開練習。', 422, 0)
                }
              }
              throw e
            }
          }
        : undefined,
    )
  } catch (e) {
    if (e instanceof ApiIssue) throw e
    throw new ApiIssue(
      (e as Error).message === 'duplicate'
        ? '模型重複了剛才的話，可以重新生成。'
        : 'AI 回覆格式有誤，請重試。這一局的分數和回合都已保留。',
      502,
      0,
    )
  }
}
