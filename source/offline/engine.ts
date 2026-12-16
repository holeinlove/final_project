import { cloudNames, glm, googleModels, cloudPolicy, type CloudModel } from '../shared/cloud'
import type { ModelChoice, Picker, ConnectProgress } from '../app/connection'
import { parseReply, turnSchema, type ChatLine, type Generation } from '../server/lib/dialogue'
import { ApiIssue } from './transport'

export type { ModelChoice, ConnectProgress } from '../app/connection'
export const isWeb = typeof location !== 'undefined' && /^https?:$/.test(location.protocol)
const devices: ModelChoice[] = [
  {
    id: 'quality',
    name: 'Qwen3.5 4B',
    badge: '約 2.4 GB',
    detail: '對話細節較豐富，建議電腦有 5 GB 可用顯示記憶體。',
    destination: '',
  },
  {
    id: 'small',
    name: 'Qwen3.5 2B',
    badge: '約 1.1 GB',
    detail: '載入較輕巧，適合短對話。建議有 3 GB 可用顯示記憶體。',
    destination: '',
  },
]
type SupportedGPU = {
  requestAdapter: () => Promise<{
    features: { has: (s: string) => boolean }
    limits: { maxStorageBufferBindingSize: number }
  } | null>
}
async function canRun() {
  try {
    const gpu = (navigator as Navigator & { gpu?: SupportedGPU }).gpu
    if (!isSecureContext || !gpu || typeof Worker === 'undefined') return false
    const card = await gpu.requestAdapter()
    return !!card && card.features.has('shader-f16') && card.limits.maxStorageBufferBindingSize >= 134217728
  } catch {
    return false
  }
}
const cloudRoot = isWeb && document.querySelector<HTMLMetaElement>('meta[name="heartline-service"]')?.content
const service =
  typeof cloudRoot === 'string' && cloudRoot === 'https://heartline-chat-tw-play.kting0722.chatgpt.site'
    ? cloudRoot
    : ''
let online: ModelChoice[] = []
const clientId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
  n.toString(16).padStart(2, '0'),
).join('')
let active: ModelChoice | undefined
let worker: Worker | undefined
let counter = 0
type WorkerNote = {
  kind: string
  id: number
  fraction?: number
  cached?: boolean
  raw?: string
  issue?: string
}
type Task = {
  id: number
  done: (r: WorkerNote) => void
  fail: (e: Error) => void
  update?: (p: ConnectProgress) => void
  timer: number
}
let job: Task | undefined
const loadFailure = '模型載入失敗。請確認網路、儲存空間及硬體加速，或改選較小的模型。'
function release() {
  const last = job
  job = undefined
  worker?.terminate()
  worker = undefined
  active = undefined
  if (last) {
    window.clearTimeout(last.timer)
    last.fail(new ApiIssue('已停止載入。', 410, 0))
  }
}
export function currentModel() {
  return active
}
function handleNote(info: WorkerNote) {
  const current = job
  if (!current || current.id !== info.id) return
  if (info.kind === 'progress') {
    current.update?.({
      fraction: info.fraction || 0,
      label:
        (info.fraction || 0) >= 0.99
          ? '準備推論引擎'
          : info.cached
            ? '讀取本機快取'
            : '載入模型，第一次可能需要幾分鐘',
    })
    return
  }
  window.clearTimeout(current.timer)
  job = undefined
  if (info.kind === 'failure') {
    const error = current.update
      ? loadFailure
      : info.issue === 'lost'
        ? '裝置已釋放顯示記憶體，請結算後重新載入。'
        : '模型沒有完成回覆，已保留輸入。'
    current.fail(new ApiIssue(error, info.issue === 'lost' ? 410 : 502, 0))
  } else current.done(info)
}
function run(
  kind: 'load' | 'chat',
  params: object,
  update?: Task['update'],
  timeout = 20000,
): Promise<WorkerNote> {
  if (job) throw new ApiIssue('仍在處理上一則訊息。', 429, 1)
  if (!worker) throw new ApiIssue('模型已卸載。', 410, 0)
  const id = ++counter
  return new Promise((done, fail) => {
    const timer = window.setTimeout(
      () => {
        if (job?.id !== id) return
        job = undefined
        if (kind === 'load') release()
        else worker?.postMessage({ kind: 'interrupt', id })
        fail(new ApiIssue(kind === 'load' ? loadFailure : '回覆超過 20 秒，已為你暫停計時。', 504, 0))
      },
      kind === 'load' ? 900000 : timeout,
    )
    job = { id, done, fail, update, timer }
    worker!.postMessage({ kind, id, ...params })
  })
}
async function lookup(): Promise<ModelChoice[] | undefined> {
  if (!service) return
  try {
    const r = await fetch(service + '/heartline/status', {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(4500),
    })
    if (!r.ok) return
    const result = await r.json()
    if (result.available !== true || result.version !== 3 || !Array.isArray(result.models)) return
    const ids: CloudModel[] = [...googleModels, glm].filter((m) => result.models.includes(m))
    const choices: ModelChoice[] = []
    const usable: CloudModel[] = Array.isArray(result.usable)
      ? ids.filter((id) => result.usable.includes(id))
      : result.ready === false
        ? []
        : ids
    const google = ids.find((m) => m !== glm)
    const first = usable[0]
    if (google)
      choices.push({
        id: 'cloud',
        name: cloudNames[google],
        destination: ids.includes(glm) ? 'Google 或備援的 Z.ai' : 'Google',
        badge: '預設 · 免下載',
        detail: !first
          ? '服務暫時受限，稍後再試。'
          : first !== google
            ? '主模型暫停，目前優先使用 ' + cloudNames[first] + '。'
            : '自動備援，聊天中會顯示實際回覆的模型。',
        blocked: !first,
      })
    if (ids.includes(glm))
      choices.push({
        id: 'glm',
        name: cloudNames[glm],
        destination: 'Z.ai',
        badge: '免下載',
        detail: usable.includes(glm) ? '只使用 Z.ai 的免費模型。' : 'Z.ai 暫時受限，稍後再試。',
        blocked: !usable.includes(glm),
      })
    return choices
  } catch {
    /* Only offer a hosted model once confirmed by the server. */
  }
}
export const picker: Picker = {
  async list() {
    const [gpu, c] = await Promise.all([canRun(), lookup()])
    online = c || []
    return [
      ...online,
      ...devices.map((m) => (gpu ? m : { ...m, blocked: true, detail: '此裝置不支援所需的 WebGPU 功能。' })),
    ]
  },
  async select(id, update) {
    if (active?.id === id) return
    release()
    const remote = online.find((m) => m.id === id && !m.blocked)
    if (remote) {
      active = remote
      return
    }
    const model = devices.find((m) => m.id === id)
    if (!model) throw new Error('找不到指定模型。')
    const owner = new Worker(new URL('./engine/heartline-v21.js', location.href), {
      type: 'module',
      name: 'Heartline',
    })
    worker = owner
    owner.onmessage = (ev) => {
      if (owner === worker) handleNote(ev.data)
    }
    owner.onerror = () => {
      if (owner === worker && job) handleNote({ id: job.id, kind: 'failure', issue: 'lost' })
    }
    try {
      await run('load', { model: id }, update)
      if (worker === owner) active = model
    } catch (e) {
      if (worker === owner) release()
      throw e
    }
  },
  cancel: release,
  release,
}
export async function infer(messages: ChatLine[], timeout = 20000): Promise<Generation> {
  if (!active || active.destination) throw new ApiIssue('模型未載入。', 410, 0)
  const result = await run('chat', { messages, schema: turnSchema }, undefined, timeout)
  return parseReply(result.raw)
}
export async function hosted<T>(payload: object): Promise<T> {
  if (!service || !active?.destination) throw new ApiIssue('雲端 AI 尚未啟用。', 503, 0)
  try {
    let message: object = payload
    if ('op' in payload && payload.op === 'start' && 'player' in payload) {
      const p = payload.player as { adult: boolean; hobbies: string[] }
      message = {
        ...payload,
        route: active.id === 'glm' ? 'glm' : 'auto',
        consent: cloudPolicy,
        player: { adult: p.adult, hobbies: p.hobbies, nickname: '玩家', prefer: '皆可', job: '', style: '' },
      }
    }
    const res = await fetch(service + '/heartline/game', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Heartline-Client': clientId },
      body: JSON.stringify(message),
      cache: 'no-store',
      signal: AbortSignal.timeout(25500),
    })
    const data = await res.json()
    if (!res.ok) throw new ApiIssue(data.error || '服務暫時無法使用。', res.status, Number(data.retry) || 0)
    return data as T
  } catch (e) {
    if (e instanceof ApiIssue) throw e
    throw new ApiIssue('雲端連線中斷，這一回合已暫停。', 503, 0)
  }
}
