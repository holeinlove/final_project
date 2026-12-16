import * as OpenCC from 'opencc-js/cn2t'
export const traditional = OpenCC.Converter({ from: 'cn', to: 'tw' })
