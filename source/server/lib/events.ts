import type { Preview } from '../../shared/bubbles'

export const eventType = 'text/event-stream; charset=utf-8'
type Result = { data: unknown; status?: number }
export function streamTurn(work: (preview: Preview) => Promise<Result>, keep?: (job: Promise<void>) => void) {
  // Finish the idempotent transaction even if its client drops mid-response.
  // A retry with the same id then gets the sealed turn without another model call.
  let open = true
  let ping: ReturnType<typeof setInterval>
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (body: string) => {
        if (open) controller.enqueue(encoder.encode(body + '\n\n'))
      }
      const emit = (value: unknown) => send('data: ' + JSON.stringify(value))
      send(': start')
      ping = setInterval(() => send(': keepalive'), 8000)
      const job = (async () => {
        try {
          const { data, status = 200 } = await work((messages) => emit({ type: 'preview', messages }))
          emit({ type: status === 200 ? 'done' : 'error', data, status })
        } catch {
          emit({ type: 'error', status: 503, data: { error: '回覆中斷，已保留訊息。', retry: 1 } })
        } finally {
          clearInterval(ping)
          if (open) controller.close()
          open = false
        }
      })()
      keep?.(job)
    },
    cancel() {
      open = false
      clearInterval(ping)
    },
  })
}
