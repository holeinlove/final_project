// Windows local launcher. Only binds to loopback. The model and keys stay outside the shared folder.
const { spawn, spawnSync } = require('node:child_process')
const { existsSync, readFileSync, mkdirSync, writeFileSync } = require('node:fs')
const { randomBytes, createHash } = require('node:crypto')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const local = path.join(process.env.LOCALAPPDATA || root, 'ChatDatingStudio')
const runtime = path.join(local, 'runtime')
const bin = path.join(runtime, 'llama', 'llama-server.exe')
const model = 'Qwen3-4B-Instruct-2507-Q5_K_M.gguf'
function release() {
  const archive = path.join(root, 'release', 'heartline.tgz')
  if (!existsSync(archive)) return path.join(root, '.output', 'server', 'index.mjs')
  const buf = readFileSync(archive)
  const digest = createHash('sha256').update(buf).digest('hex')
  if (digest !== readFileSync(archive + '.sha256', 'utf8').trim())
    throw Error('The game bundle is incomplete. Rebuild with pnpm run bundle.')
  const folder = path.join(local, 'games', digest.slice(0, 16))
  const marker = path.join(folder, '.ready')
  if (!existsSync(marker)) {
    mkdirSync(folder, { recursive: true })
    const tar = path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe')
    const proc = spawnSync(tar, ['-xzf', '-', '-C', folder], { input: buf, windowsHide: true, cwd: local })
    if (proc.status !== 0 || !existsSync(path.join(folder, 'server', 'index.mjs')))
      throw Error('Cannot unpack game to local storage: ' + (proc.stderr || proc.error))
    writeFileSync(marker, digest)
  }
  return path.join(folder, 'server', 'index.mjs')
}
const port = Number(process.env.HEART_PORT || 4173)
const host = 'http://127.0.0.1:' + port
const infer = 'http://127.0.0.1:8184'
const children = []
let closing = false
function shutdown(status = 0) {
  if (closing) return
  closing = true
  for (const child of children) if (child.exitCode === null) child.kill()
  process.exitCode = status
}
function launch(file, params, env) {
  const child = spawn(file, params, {
    cwd: existsSync(runtime) ? runtime : root,
    env,
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  children.push(child)
  child.on('error', (e) => {
    console.error(e.message)
    shutdown(1)
  })
  child.on('exit', (code) => {
    if (!closing) {
      console.error('Service closed.')
      shutdown(code || 1)
    }
  })
  return child
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(signal, () => shutdown())
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function probe(url) {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(1100) })
  } catch {
    return null
  }
}
async function ready(url) {
  for (let i = 0; i < 145 && !closing; i++) {
    if ((await probe(url))?.ok) return
    await wait(400)
  }
  throw Error('Service unavailable: ' + url)
}
function openGame() {
  console.log('Heartline   ' + host + '   |   ' + host + '/#studio')
  if (!process.argv.includes('--headless'))
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', host], {
      windowsHide: true,
      stdio: 'ignore',
    }).unref()
}
async function main() {
  const entry = release()
  if (!existsSync(entry)) throw Error('Run pnpm build before launching.')
  const existing = await probe(host + '/api/status')
  if (existing?.ok && (await existing.json()).provider) {
    openGame()
    return
  }
  if (existing) throw Error('Game port is busy.')
  const token = process.env.LOCAL_AI_TOKEN || randomBytes(30).toString('hex')
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: String(port),
    SESSION_SECRET: randomBytes(32).toString('hex'),
  }
  if (existsSync(bin) && existsSync(path.join(runtime, model)) && !process.argv.includes('--demo')) {
    if (await probe(infer + '/health')) throw Error('Local AI port 8184 already in use.')
    console.log('Preparing local Qwen. This can take a minute...')
    launch(
      bin,
      [
        '-m',
        model,
        '--host',
        '127.0.0.1',
        '--port',
        '8184',
        '-ngl',
        '99',
        '-c',
        '8192',
        '-np',
        '1',
        '--cache-ram',
        '128',
        '--no-webui',
        '--sleep-idle-seconds',
        '300',
        '--alias',
        'Qwen3-4B-Instruct-2507',
        '--no-mmproj',
        '--log-disable',
      ],
      { ...process.env, LLAMA_API_KEY: token },
    )
    env.LOCAL_AI_TOKEN = token
    env.LOCAL_AI_URL = infer
    await ready(infer + '/health')
    const warm = await fetch(infer + '/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({
        model: 'Qwen3-4B-Instruct-2507',
        messages: [{ role: 'user', content: '暖機測試。'.repeat(260) }],
        max_tokens: 1,
      }),
      signal: AbortSignal.timeout(65000),
    })
    if (!warm.ok) throw Error('Model warmup failed.')
    await warm.text()
  } else {
    delete env.LOCAL_AI_URL
    delete env.GROQ_API_KEY
    console.log('Rules demo only.')
  }
  launch(process.execPath, [entry], env)
  await ready(host + '/api/status')
  openGame()
  console.log('Keep this window open while playing. Press Ctrl+C to quit.')
}
main().catch((e) => {
  console.error(e.message)
  shutdown(1)
})
