import { z } from 'zod'
const word = (n: number, min = 0) =>
  z
    .string()
    .trim()
    .refine((s) => [...s].length >= min && [...s].length <= n && !/[\u0000-\u0008\u000E-\u001F]/.test(s))
const player = z.strictObject({
  nickname: word(12, 1),
  adult: z.literal(true),
  prefer: z.enum(['男', '女', '皆可']),
  hobbies: z.array(word(12, 1)).max(5),
  job: word(25),
  style: word(25),
})
const options = z.strictObject({
  seconds: z.union([z.literal(0), z.literal(30), z.literal(60)]),
  force: z.boolean(),
})
const state = { token: z.string().min(40).max(120000), elapsed: z.number().int().nonnegative().max(600000) }
export const input = z.discriminatedUnion('op', [
  z.strictObject({
    op: z.literal('start'),
    n: z.number().int().min(0).max(3),
    player,
    options,
    mode: z.enum(['live', 'demo']),
  }),
  z.strictObject({
    op: z.literal('turn'),
    ...state,
    turn: z.number().int().min(1).max(12),
    id: z.string().regex(/^[\w-]{8,80}$/),
    text: word(300, 1),
  }),
  z.strictObject({ op: z.literal('end'), ...state }),
])
