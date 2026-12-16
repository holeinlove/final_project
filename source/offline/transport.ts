// Installed by the standalone build only. No network, provider, accounts or saved chats.
import { initial, reveal, report, type State } from '../server/lib/rules'
import { simulate } from '../server/lib/scenario'
import { input } from '../server/lib/validate'

export class ApiIssue extends Error {
  constructor(
    message: string,
    public status: number,
    public retry: number,
  ) {
    super(message)
  }
}
export async function serviceInfo() {
  return { available: false, model: '', provider: 'offline' }
}
let state: State | undefined
let token = ''
function nonce() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
}
type Inference = (s: State, text: string, elapsed: number) => Promise<State>
export async function request<T>(payload: object, infer?: Inference): Promise<T> {
  const data = input.safeParse(payload)
  if (!data.success) throw new ApiIssue('請檢查資料，訊息限 1 到 300 字。', 400, 0)
  const b = data.data
  if (b.op === 'start') {
    if (b.mode !== 'demo' && !infer) throw new ApiIssue('離線版只有規則示範。', 400, 0)
    token = nonce()
    state = initial(b.n, b.player, b.mode, b.options, nonce(), crypto.getRandomValues(new Uint32Array(1))[0])
    return reveal(state, token) as T
  }
  if (!state || b.token !== token) throw new ApiIssue('這一局已結束，請重新配對。', 410, 0)
  if (b.op === 'end') {
    const results = report(state, b.elapsed)
    state = undefined
    token = ''
    return results as T
  }
  if (state.finish || state.logs.length + 1 !== b.turn || b.elapsed >= state.remaining)
    throw new ApiIssue('回合不符或時間已到，請結算本局。', 409, 0)
  const current = state
  const next =
    current.mode === 'live' && infer
      ? await infer(current, b.text, b.elapsed)
      : current.mode === 'demo'
        ? simulate(current, b.text, b.elapsed)
        : null
  if (!next) throw new ApiIssue('模型已卸載，請重新開局。', 410, 0)
  if (state !== current || token !== b.token) throw new ApiIssue('這一局已結束，請重新配對。', 410, 0)
  state = next
  token = nonce()
  return reveal(state, token) as T
}
