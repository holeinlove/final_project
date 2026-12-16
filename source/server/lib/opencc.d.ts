declare module 'opencc-js/cn2t' {
  export function Converter(setup: { from: string; to: string }): (text: string) => string
}
