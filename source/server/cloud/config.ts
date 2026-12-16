import { googleModels, glm, type CloudModel } from '../../shared/cloud'
export type Statement = {
  bind(...values: (string | number | null)[]): Statement
  first<T>(): Promise<T | null>
  run(): Promise<{ meta: { changes: number } }>
  all<T>(): Promise<{ results: T[] }>
}
export type Database = { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<unknown[]> }
export type Bindings = {
  DB: Database
  ASSETS?: { fetch(request: Request): Promise<Response> }
  SESSION_SECRET?: string
  // The Site owner intentionally assigned these non-standard variable names.
  // ZAI_API_KEY is ONLY the Google key. chat_API is ONLY the Z.ai key.
  ZAI_API_KEY?: string
  chat_API?: string
  GEMINI_BASE_URL?: string
  GEMINI_MODEL?: string
  GEMINI_FALLBACK_MODELS?: string
}
export class ServiceError extends Error {
  constructor(
    public status: number,
    message: string,
    public retry = 0,
  ) {
    super(message)
  }
}
export const googleBase = 'https://generativelanguage.googleapis.com/v1beta/openai/'
export const glmEndpoint = 'https://api.z.ai/api/paas/v4/chat/completions'
export const outputHeaders = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}
const territories = new Set(
  'AD AE AG AI AL AM AN AO AQ AR AS AU AW AZ BA BB BD BF BH BI BJ BL BM BN BO BQ BR BS BT BW BZ CA CC CD CF CG CI CK CL CM CO CR CS CV CX DD DJ DM DO DZ EC EG EH ER ET FJ FK FM FO GA GD GE GG GH GI GL GM GN GQ GS GT GU GW GY HM HN HT ID IL IM IN IO IQ JE JM JO JP KE KG KH KI KM KN KR KW KY KZ LA LB LC LK LR LS LY MA MC MD ME MG MH MK ML MN MP MR MS MU MV MW MX MY MZ NA NC NE NF NG NH NI NP NR NU NZ OM PA PE PG PH PK PM PN PR PS PW PY QA RH RW SA SB SC SD SG SH SL SM SN SO SR SS ST SV SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VD VE VG VI WF WS XK YD ZA ZM'.split(
    ' ',
  ),
)
export function isReady(env: Bindings) {
  return !!env.DB && !!env.SESSION_SECRET && env.SESSION_SECRET.length >= 40
}
// Some hosting proxies do not forward country data. The adult player must
// also confirm eligibility in the client before starting a cloud session.
export function routes(env: Bindings, region = ''): CloudModel[] {
  const allowGoogle = !region || territories.has(region.toUpperCase())
  const google = env.ZAI_API_KEY?.trim()
  const ids: CloudModel[] = []
  if (
    google &&
    allowGoogle &&
    (!env.GEMINI_BASE_URL || env.GEMINI_BASE_URL === googleBase) &&
    (!env.GEMINI_MODEL || env.GEMINI_MODEL === googleModels[0])
  ) {
    ids.push(googleModels[0])
    const requested = (env.GEMINI_FALLBACK_MODELS ?? googleModels.slice(1).join(','))
      .split(',')
      .map((x) => x.trim())
    for (const id of googleModels.slice(1)) if (requested.includes(id)) ids.push(id)
  }
  if (env.chat_API?.trim()) ids.push(glm)
  return ids
}
export function family(model: CloudModel) {
  return model === glm ? 'glm' : 'google'
}
export const expiry = 45 * 60
