import { gameRequest } from './gameRequest'
import type { TurnStream } from '../shared/bubbles'
export { ApiIssue } from '../shared/apiIssue'

export async function serviceInfo(): Promise<{ available: boolean; model: string; provider: string }> {
  const r = await fetch('/api/status', { cache: 'no-store' })
  if (!r.ok) throw Error('目前無法確認服務狀態。')
  return r.json()
}
export function request<T>(payload: object, stream?: TurnStream): Promise<T> {
  return gameRequest<T>('/api/game', payload, stream)
}
