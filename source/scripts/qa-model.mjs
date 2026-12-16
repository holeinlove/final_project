// Test against a private, short-lived llama.cpp process with synthetic data.
// Do not enable prompt tracing on the player's actual game.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'

const runtime = join(process.env.LOCALAPPDATA, 'ChatDatingStudio', 'runtime')
const url = 'http://127.0.0.1:8185'
const key = randomBytes(32).toString('hex')
const check = () => fetch(url + '/health', { signal: AbortSignal.timeout(900) }).catch(() => null)
if (await check()) throw Error('Test port already in use')
const model = spawn(
  join(runtime, 'llama', 'llama-server.exe'),
  [
    '-m',
    'Qwen3-4B-Instruct-2507-Q5_K_M.gguf',
    '--host',
    '127.0.0.1',
    '--port',
    '8185',
    '-ngl',
    '99',
    '-c',
    '8192',
    '-np',
    '1',
    '--no-webui',
    '--no-mmproj',
    '--alias',
    'Qwen3-4B-Instruct-2507',
    '--log-disable',
  ],
  { cwd: runtime, windowsHide: true, env: { ...process.env, LLAMA_API_KEY: key }, stdio: 'ignore' },
)
const ended = once(model, 'exit')
try {
  for (let t = 0; t < 110 && model.exitCode === null; t++) {
    if ((await check())?.ok) break
    await wait(500)
  }
  if (model.exitCode !== null || !(await check())?.ok) throw Error('Cannot start local inference')
  for (const args of [['scripts/probe.ts', 'probe-3'], ['scripts/recall.ts']]) {
    const child = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', ...args], {
      stdio: 'inherit',
      windowsHide: true,
      env: { ...process.env, LOCAL_AI_URL: url, LOCAL_AI_TOKEN: key },
    })
    const [code] = await once(child, 'exit')
    if (code) process.exitCode = code
  }
} finally {
  if (model.exitCode === null) model.kill()
  await ended
}
