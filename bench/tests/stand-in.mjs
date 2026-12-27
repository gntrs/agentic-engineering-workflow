// the real runner with a stand in for the claude cli, in a throwaway home: what the runner's tests share.
// nothing here calls a model, and nothing touches the real ~/.claude
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { useSandbox } from '../run.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

export const ok = (run, name) => run.check.checks.find(c => c.name.startsWith(name))?.ok
export const LABEL = `sed -i.bak 's/>Feed now</>Feed</' public/index.html && rm public/index.html.bak && sed -i.bak 's/Feed now/Feed/' test/api.test.mjs && rm test/api.test.mjs.bak`
export const ASK = 'nothing is pushed.\n\non your yes:\n1. commit the 2 files above\n2. push fix/feed-label\n\nyour move: say yes.'

// bench1(script, args, out, { bench, more, mem }): one batch. more is added to its environment, mem is the memory of the
// machine as memory.mjs reads it in a test. a run can write it too, at $HOME/.npm/mem. script is what the stand in plays, see fake-claude.mjs
export function standIn() {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-e2e-'))), home = path.join(tmp, 'home'), bin = path.join(tmp, 'cli', 'bin'), src = path.join(tmp, 'src')
  for (const d of ['.claude/projects', '.npm']) fs.mkdirSync(path.join(home, d), { recursive: true })
  fs.mkdirSync(bin, { recursive: true })
  for (const d of ['Library/Caches', '.cache']) { const pw = path.join(os.homedir(), d, 'ms-playwright'); if (fs.existsSync(pw)) { fs.mkdirSync(path.join(home, d), { recursive: true }); fs.symlinkSync(pw, path.join(home, d, 'ms-playwright')) } }
  fs.copyFileSync(path.join(here, 'fake-claude.mjs'), path.join(bin, 'claude.mjs'))
  fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${bin}/claude.mjs" "$@"\n`, { mode: 0o755 })
  for (const d of ['skills/cook', 'rules', 'tools', 'setup']) fs.mkdirSync(path.join(src, d), { recursive: true })
  fs.writeFileSync(path.join(src, 'skills/cook/SKILL.md'), '# cook\n'); fs.writeFileSync(path.join(src, 'rules/RULES.md'), '# rules\n'); fs.writeFileSync(path.join(src, 'setup/files.txt'), 'skill cook\n')
  const git = (...a) => execFileSync('git', ['-C', src, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a])
  execFileSync('git', ['init', '-q', '-b', 'main', src]); git('add', '-A'); git('commit', '-q', '-m', 'x')

  function bench1(script, args, out, { bench = path.join(here, '..'), more = {}, mem = '40 5' } = {}) {
    fs.writeFileSync(path.join(home, '.npm', 'mem'), mem)
    fs.writeFileSync(path.join(bin, 'script.json'), JSON.stringify(script)); for (const f of fs.readdirSync(path.join(home, '.npm'))) if (f.startsWith('sessions-')) fs.rmSync(path.join(home, '.npm', f))
    const env = { ...process.env, CLAUDE_CONFIG_DIR: undefined, BENCH_MEM: path.join(home, '.npm', 'mem'), ...more, HOME: home, PATH: `${bin}:${process.env.PATH}` }
    assert.equal(execFileSync('/usr/bin/which', ['claude'], { env, encoding: 'utf8' }).trim(), path.join(bin, 'claude'), 'the stand in is the only claude on the path')
    const version = args.includes('--arm') || args.includes('--bare') ? [] : ['--src', src, '--label', 'x']
    const r = spawnSync(process.execPath, [path.join(bench, 'run.mjs'), ...version, '--out', out, ...(useSandbox() ? [] : ['--no-sandbox']), ...args], { env, encoding: 'utf8', timeout: 300000 })
    const read = (t, n, dir = out) => JSON.parse(fs.readFileSync(path.join(dir, t, `run-${n}`, 'run.json'), 'utf8'))
    return { ...r, read, log: r.stdout + r.stderr }
  }
  // race(script, args, out, more): bench/race.sh, with sleeps of 0 or 1 s. { p, end }, end is { code, said, log }. with no
  // script the last one goes on
  function race(script, args, out, more = {}) {
    if (script) { fs.writeFileSync(path.join(bin, 'script.json'), JSON.stringify(script)); for (const f of fs.readdirSync(path.join(home, '.npm'))) if (f.startsWith('sessions-') || f === 'renewed') fs.rmSync(path.join(home, '.npm', f)) }
    fs.writeFileSync(path.join(home, '.npm', 'mem'), '40 5')
    const env = { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}`, BENCH_MEM: path.join(home, '.npm', 'mem'), RACE_NAPS: '0 0', RACE_SOON: '0', RACE_TICK: '1', RACE_WAIT: '1', ...more }; for (const k of ['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_API_KEY']) if (!(k in more)) delete env[k]
    const p = spawn('/bin/bash', [path.join(here, '..', 'race.sh'), ...args, '--out', out], { env, stdio: ['ignore', 'pipe', 'pipe'] }); let said = ''
    for (const s of [p.stdout, p.stderr]) s.on('data', d => (said += d))
    return { p, end: new Promise(r => p.on('close', code => r({ code, said, log: fs.existsSync(path.join(out, 'race.log')) ? fs.readFileSync(path.join(out, 'race.log'), 'utf8') : '' }))) }
  }
  return { tmp, home, bin, src, bench1, race }
}
