// One model message can yield several bubbles, but only one scored turn.
// The model response is bounded. Re-splitting its prefix also lets us attach
// a closing quote or a second punctuation mark arriving in the next chunk.
export function sentences(buffer: string, final = true) {
  const parts: string[] = []
  let start = 0
  const take = (end: number) => {
    const value = buffer.slice(start, end).trim()
    if (value) parts.push(value)
    start = end
  }
  const ends = /[。！？!?\.]+[」』”’"）)\]】]*|[\r\n]+/gu
  for (const match of buffer.matchAll(ends)) {
    const i = match.index!
    const end = i + match[0].length
    if (
      match[0] === '.' &&
      /\d/.test(buffer[i - 1] || '') &&
      (/\d/.test(buffer[end] || '') || (!final && end === buffer.length))
    )
      continue
    take(end)
  }
  if (final) take(buffer.length)
  return parts
}
export function splitMessages(messages: string[]) {
  return messages.flatMap((value) => sentences(value))
}
export function typingDelay(sentence: string) {
  return Math.min(2000, 800 + 45 * Math.max(0, [...sentence.trim()].length - 1))
}
export type Preview = (sentences: string[]) => void
export type TurnStream = { preview: Preview; signal: AbortSignal }
