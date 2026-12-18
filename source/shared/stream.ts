// Inactivity and wall-clock limits are separate. Each model can stall, but
// retries, chat keepalives and a trickle of tokens cannot extend the deadline.
export const idleMs = 20000
export const turnMs = 60000
export function watchdog(idle: number, max: number, parent?: AbortSignal, first = idle) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  const deadline = setTimeout(abort, max)
  let timer: ReturnType<typeof setTimeout>
  const pulse = (duration = idle) => {
    clearTimeout(timer)
    timer = setTimeout(abort, duration)
  }
  if (parent?.aborted) abort()
  else parent?.addEventListener('abort', abort, { once: true })
  pulse(first)
  return {
    signal: controller.signal,
    pulse,
    close() {
      clearTimeout(timer)
      clearTimeout(deadline)
      parent?.removeEventListener('abort', abort)
    },
  }
}

// SSE frames are not TCP chunks. A character, CRLF, event or JSON escape
// can be split across reads. Comments are transport keepalives, not content.
export async function* readEvents(response: Response, activity?: () => void) {
  if (!response.body) throw Error('missing stream')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let buffer = ''
  let bytes = 0
  let ended = false
  const data: string[] = []
  try {
    for (;;) {
      const { value, done } = await reader.read()
      ended = done
      bytes += value?.byteLength || 0
      if (bytes > 1024 * 1024) throw Error('oversize stream')
      if (!done) activity?.()
      buffer += decoder.decode(value, { stream: !done })
      let offset = 0
      for (let i = 0; i < buffer.length; i++) {
        const c = buffer[i]
        if (c !== '\n' && c !== '\r') continue
        if (c === '\r' && i + 1 === buffer.length && !done) break
        const line = buffer.slice(offset, i)
        if (c === '\r' && buffer[i + 1] === '\n') i++
        offset = i + 1
        if (line === '') {
          if (data.length) yield data.splice(0).join('\n')
        } else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
      }
      buffer = buffer.slice(offset)
      if (done) break
    }
    // Some compatible gateways omit the final blank line.
    if (buffer.startsWith('data:')) data.push(buffer.slice(5).replace(/^ /, ''))
    if (data.length) yield data.join('\n')
  } finally {
    if (!ended) void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
