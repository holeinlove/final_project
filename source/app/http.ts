export async function serviceInfo(): Promise<{ available: boolean; model: string; provider: string }> {
  const r = await fetch('/api/status', { cache: 'no-store' })
  if (!r.ok) throw Error('目前無法確認服務狀態。')
  return r.json()
}
export class ApiIssue extends Error {
  constructor(
    message: string,
    public status: number,
    public retry: number,
  ) {
    super(message)
  }
}
export async function request<T>(payload: object): Promise<T> {
  const response = await fetch('/api/game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(26000),
  })
  const body = await response.json()
  if (!response.ok) throw new ApiIssue(body.error || '請求失敗，稍後再試。', response.status, body.retry || 0)
  return body as T
}
