import { config } from '../lib/provider'
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const c = config()
  let available = !!c
  if (c?.type === 'local') {
    try {
      const r = await fetch(new URL('/health', c.url), { signal: AbortSignal.timeout(2500) })
      available = r.ok || r.status === 503
    } catch {
      available = false
    }
  }
  return { provider: c?.type || 'none', available, model: c?.model || '' }
})
