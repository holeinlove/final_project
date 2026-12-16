import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('docs/evidence', { recursive: true })
for (const task of ['lint', 'typecheck', 'test', 'build', 'bundle', 'offline']) {
  const command = {
    lint: ['eslint', 'app.vue', 'app', 'shared', 'server', 'tests', 'scripts', 'offline'],
    typecheck: ['nuxt', 'typecheck'],
    test: ['tsx', '--test', 'tests/*.test.ts'],
    build: ['nuxt', 'build'],
    bundle: ['node', 'scripts/pack.cjs'],
    offline: ['node', 'scripts/standalone.mjs'],
  }[task]
  const args =
    command[0] === 'node'
      ? command.slice(1)
      : command[0] === 'nuxt'
        ? ['node_modules/nuxt/bin/nuxt.mjs', ...command.slice(1)]
        : command[0] === 'tsx'
          ? ['node_modules/tsx/dist/cli.mjs', ...command.slice(1)]
          : ['node_modules/eslint/bin/eslint.js', ...command.slice(1)]
  const p = spawnSync(process.execPath, args, {
    encoding: 'utf-8',
    env: { ...process.env, NUXT_TELEMETRY_DISABLED: '1', NO_COLOR: '1' },
    windowsHide: true,
  })
  const output = (p.stdout || '') + (p.stderr || '')
  writeFileSync(
    'docs/evidence/' + (task === 'offline' ? 'offline-build' : task) + '.txt',
    command.join(' ') + '\nExit code: ' + p.status + '\n' + output,
  )
  console.log(task, p.status)
  if (p.status !== 0) {
    console.error(output.slice(0, 800))
    process.exitCode = 1
    if (task === 'build') break
  }
}
