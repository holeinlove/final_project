// Public labels only. The allowlist also prevents arbitrary model IDs from
// being injected through response data, user input or a bad configuration.
export const googleModels = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-3.6-flash',
] as const
export const glm = 'glm-4.7-flash' as const
export const cloudNames = {
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'glm-4.7-flash': 'GLM-4.7-Flash',
}
export type CloudModel = keyof typeof cloudNames
export const cloudPolicy = 'adult-fiction-v1'
export function displayModel(key?: string) {
  return key && Object.hasOwn(cloudNames, key) ? cloudNames[key as CloudModel] : ''
}
