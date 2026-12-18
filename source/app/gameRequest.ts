import { ApiIssue } from '../shared/apiIssue'
import type { TurnStream } from '../shared/bubbles'
import { readEvents, turnMs, watchdog } from '../shared/stream'

// Both the self-hosted and public games use this protocol. Only an actual
// model turn requests events. Starts, receipts and reports also accept JSON.
export async function gameRequest<T>(
  url: string,
  payload: object,
  stream?: TurnStream,
  client?: string,
): Promise<T> {
  const watch = watchdog(28000, stream ? turnMs + 15000 : 28000, stream?.signal)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: stream ? 'text/event-stream' : 'application/json',
        ...(client ? { 'X-Heartline-Client': client } : {}),
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
      ...(client ? ({ credentials: 'omit', referrerPolicy: 'no-referrer' } as const) : {}),
      signal: watch.signal,
    })
    if (!response.ok || !response.headers.get('content-type')?.includes('text/event-stream')) {
      const result = await response.json()
      if (!response.ok)
        throw new ApiIssue(result.error || '服務暫時無法使用。', response.status, Number(result.retry) || 0)
      return result as T
    }
    for await (const frame of readEvents(response, watch.pulse)) {
      const event = JSON.parse(frame)
      if (event.type === 'error')
        throw new ApiIssue(
          event.data?.error || '回覆中斷，已暫停計時。',
          event.status,
          Number(event.data?.retry) || 0,
        )
      if (
        event.type === 'preview' &&
        Array.isArray(event.messages) &&
        event.messages.every((v: unknown) => typeof v === 'string' && v.trim())
      )
        stream?.preview(event.messages)
      if (event.type === 'done' && event.data?.token && Array.isArray(event.data.reply?.messages))
        return event.data as T
    }
    throw Error('missing turn receipt')
  } catch (e) {
    if (e instanceof ApiIssue) throw e
    throw new ApiIssue(
      watch.signal.aborted
        ? '連線等待過久，已保留訊息並暫停計時。'
        : '回覆途中連線中斷，已保留訊息並暫停計時。',
      watch.signal.aborted ? 504 : 503,
      0,
    )
  } finally {
    watch.close()
  }
}
