// Catch obvious contact/credential strings before they leave the browser.
// This is deliberately a warning guard, not a promise of anonymisation.
export function privateText(text: string) {
  return /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+886[ -]?9|09)(?:[ -]?\d){8}\b|\b[A-Z][12]\d{8}\b|(?:我的|本人|聯絡)?(?:電話|手機|住址|地址|密碼|身分證|身份證|信用卡)(?:是|為|號碼|[:：]){1,3}\s*[\p{L}\d]{3,}|(?:AIza|gsk_|sk-|github_pat_|ghp_|AQ\.)[a-zA-Z0-9_-]{15,}/iu.test(
    text.normalize('NFKC'),
  )
}
