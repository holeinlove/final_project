// Server and offline builds do not have an interactive model picker.
// The web build replaces just this module with offline/engine.ts.
export type ModelChoice = {
  id: string
  name: string
  badge: string
  detail: string
  destination: string
  blocked?: boolean
}
export type ConnectProgress = { fraction: number; label: string }
export type Picker = {
  list: () => Promise<ModelChoice[]>
  select: (id: string, report: (p: ConnectProgress) => void) => Promise<void>
  cancel: () => void
  release: () => void
}
export const picker: Picker = {
  list: async () => [],
  select: async () => {},
  cancel: () => {},
  release: () => {},
}
