import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { type Database, type Bindings, googleBase } from '../server/cloud/config'
import { googleModels } from '../shared/cloud'

// A synthetic, in-memory environment. No production storage or credentials.
export function cloudFixture() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(readFileSync('scripts/cloud/drizzle/0000_heartline_limits.sql', 'utf8'))
  const db: Database = {
    prepare(sql) {
      const stm = sqlite.prepare(sql)
      let values: (string | number | null)[] = []
      return {
        bind(...v) {
          values = v
          return this
        },
        async run() {
          return { meta: { changes: Number(stm.run(...values).changes) } }
        },
        async first<T>() {
          return (stm.get(...values) as T) || null
        },
        async all<T>() {
          return { results: stm.all(...values) as T[] }
        },
      }
    },
    async batch(stms) {
      return Promise.all(stms.map((x) => x.run()))
    },
  }
  const env: Bindings = {
    DB: db,
    SESSION_SECRET: 'testing-ephemeral-around-a-local-sqlite-db-only-123',
    ZAI_API_KEY: 'fake-google-credential',
    chat_API: 'fake-glm-credential',
    GEMINI_MODEL: googleModels[0],
    GEMINI_BASE_URL: googleBase,
    GEMINI_FALLBACK_MODELS: googleModels.slice(1).join(','),
  }
  return { env, sqlite }
}
