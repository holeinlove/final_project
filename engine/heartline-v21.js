// This worker is fetched only after the player picks a model. No prompt or
// generated text is sent out of the worker except to its owning game page.
import { CreateMLCEngine } from './mlc-v0289.js'
import { traditional } from './traditional.js'
const ids = { small: 'Qwen3.5-2B-q4f16_1-MLC', quality: 'Qwen3.5-4B-q4f16_1-MLC' }
let engine = null
let turn = 0
let busy = Promise.resolve()
self.onmessage = ({ data }) => {
  const { kind, id, model, messages, schema } = data
  if (kind === 'interrupt') {
    if (turn === id) engine?.interruptGenerate()
    return
  }
  const tell = (payload) => self.postMessage({ id, ...payload })
  busy = busy.then(async () => {
    turn = id
    try {
      if (kind === 'load' && Object.hasOwn(ids, model)) {
        engine = await CreateMLCEngine(
          ids[model],
          {
            logLevel: 'ERROR',
            initProgressCallback: (info) => {
              tell({
                kind: 'progress',
                fraction: Math.max(0, Math.min(1, info.progress || 0)),
                cached: /from cache/i.test(info.text),
              })
            },
          },
          { context_window_size: 4096 },
        )
        tell({ kind: 'ready' })
      } else if (kind === 'chat' && engine) {
        await engine.resetChat()
        const result = await engine.chat.completions.create({
          messages,
          max_tokens: 145,
          temperature: 0.45,
          top_p: 0.84,
          frequency_penalty: 0.16,
          presence_penalty: 0.23,
          repetition_penalty: 1.03,
          extra_body: { enable_thinking: false },
          response_format: { type: 'json_object', schema: JSON.stringify(schema) },
        })
        const raw = result.choices[0]?.message.content || ''
        tell({ kind: 'result', raw: traditional(raw) })
      } else tell({ kind: 'failure', issue: 'lost' })
    } catch (e) {
      tell({
        kind: 'failure',
        issue: /out of memory|device lost|GPUDevice|device was destroyed/i.test(String(e))
          ? 'lost'
          : 'inference',
      })
    }
  })
}
