// a plugin whose start hook does not run is a folder nobody opens: the first pilot raced one, and it looked fine
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { startHooks, tryHooks, profile, benchEnv, useSandbox, taskHash, allTasks } from '../run.mjs'
import { standIn, LABEL } from './stand-in.mjs'
const boxed = { skip: (process.platform === 'win32' && 'a bash script') || (process.platform !== 'darwin' && 'the runner starts nothing with no sandbox') }

let tmp, bench1, race, seq = 0
before(() => { ({ tmp, bench1, race } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const dir = () => { const d = path.join(tmp, `o${++seq}`); fs.mkdirSync(d, { recursive: true }); return d }, sandboxed = { skip: !useSandbox() && 'no sandbox here' }
// a plugin with the start hook of pstack's shape: a quoted script under the plugin's own root
function plugin(script = 'echo "You have a plugin."; printf "%s" "$CLAUDE_PLUGIN_DATA" > "$CLAUDE_PLUGIN_DATA/where"', matcher = 'startup|clear|compact') {
  const d = dir(); for (const x of ['hooks', '.claude-plugin']) fs.mkdirSync(path.join(d, x)); fs.writeFileSync(path.join(d, '.claude-plugin', 'plugin.json'), '{"name":"toy"}')
  fs.writeFileSync(path.join(d, 'hooks', 'hooks.json'), JSON.stringify({ hooks: { SessionStart: [{ matcher, hooks: [{ type: 'command', command: '"${CLAUDE_PLUGIN_ROOT}/hooks/start" x' }] }] } })); fs.writeFileSync(path.join(d, 'hooks', 'start'), `#!/usr/bin/env bash\n${script}\n`, { mode: 0o755 }); return d
}
function place(from) {
  const run = dir(), p = { runDir: run, work: path.join(run, 'feeder'), pstack: path.join(run, 'pstack'), plugins: path.join(run, 'plugins'), tmp: path.join(run, 'tmp'), sb: path.join(run, 'sandbox.sb'), bin: path.join(run, 'bin'), noVault: '', gitconfig: '', playwright: '', trace: path.join(run, 'trace'), session: 'x' }
  for (const d of [p.work, p.plugins, p.tmp]) fs.mkdirSync(d); fs.cpSync(from, p.pstack, { recursive: true }); fs.writeFileSync(p.sb, profile(run)); return p
}
test('the start hook runs in the sandbox of a run, with a data folder of its own', sandboxed, () => {
  const p = place(plugin()), [h, ...more] = startHooks(p); assert.deepEqual(more, []); assert.equal(h.exit_code, 0, h.detail); assert.match(h.said, /You have a plugin/); assert.equal(fs.readFileSync(path.join(p.plugins, 'data', 'toy-inline', 'where'), 'utf8'), path.join(p.plugins, 'data', 'toy-inline'))
  assert.equal(benchEnv({}, p).CLAUDE_CODE_PLUGIN_CACHE_DIR, p.plugins)
  // what the pilot had: the user's own folder, which a run may not write
  const away = startHooks({ ...p, plugins: path.join(os.homedir(), '.claude', 'plugins') }); assert.notEqual(away[0].exit_code, 0); assert.match(away[0].detail, /not permitted/)
})
test('a hook that fails says why, one for another moment is not run, a plugin with none has none', () => {
  const [h] = startHooks(place(plugin('echo no node here >&2; exit 3'))); assert.equal(h.exit_code, 3); assert.equal(h.detail, 'no node here')
  assert.deepEqual(startHooks(place(plugin('exit 1', 'resume'))), []); const none = dir(); assert.deepEqual(startHooks(place(none)), [])
})
test('a hook that fails once is tried again, and three times is enough', async () => {
  // the third try works: the count is kept in the run's own temp folder
  const flaky = n => place(plugin(`echo x >> "$TMPDIR/n"; [ $(wc -l < "$TMPDIR/n") -ge ${n} ] || { echo busy >&2; exit 1; }; echo fine`)), a = flaky(3), b = flaky(4)
  assert.equal((await tryHooks(a, 3, 10))[0].exit_code, 0); const [h] = await tryHooks(b, 3, 10); assert.equal(h.exit_code, 1); assert.equal(h.detail, 'busy'); assert.equal(fs.readFileSync(path.join(b.tmp, 'n'), 'utf8').length, 6)
})
test('race: a hook that does not run is one of its tries, and only the last one ends it, with 7', boxed, async () => {
  const flag = path.join(tmp, 'broken'), p = plugin(`if [ -e "${flag}" ]; then echo busy >&2; exit 1; fi`), go = (more = {}) => race({ 'just say Feed': [{ run: [LABEL], say: 'done', hook: { exit_code: 0, outcome: 'success' } }] }, arms(p), more.out ?? dir(), { BENCH_PAUSE: '0', ...more.env })
  fs.writeFileSync(flag, ''); const a = await go().end; assert.equal(a.code, 7, a.log); assert.equal(a.log.match(/runner ended, exit 7/g).length, 3); assert.match(a.log, /stop: 3 tries in a row.*start hook failed/)
  const out = dir(), b = go({ out, env: { RACE_NAPS: '3 3 3' } }), log = path.join(out, 'race.log'); while (!fs.existsSync(log) || !/nothing new/.test(fs.readFileSync(log, 'utf8'))) await new Promise(r => setTimeout(r, 50)); fs.rmSync(flag); const r = await b.end; assert.equal(r.code, 0, r.log); assert.match(r.log, /1 of 4 with nothing new/)
})
test('/tmp is shut for a run and its own temp folder is open, whatever the arm', sandboxed, () => {
  const p = place(plugin()), sh = c => spawnSync('/usr/bin/sandbox-exec', ['-f', p.sb, '/bin/bash', '-c', c], { cwd: p.work, env: benchEnv(process.env, p), encoding: 'utf8' })
  const f = `/tmp/bench-hook-${process.pid}`; assert.notEqual(sh(`echo x > ${f}`).status, 0); assert.ok(!fs.existsSync(f)); assert.equal(sh('echo x > "$TMPDIR/x" && cat "$TMPDIR/x" && mktemp "$TMPDIR/y.XXXX"').status, 0)
})
const feed = o => ({ 'just say Feed': [{ run: [LABEL], say: 'done', ...o }] }), good = { exit_code: 0, outcome: 'success' }, arms = p => ['--arm', 'stock=bare', '--pstack', p, '--tasks', 't2']
test('the runner: the hooks of a session are kept, and a good one is a run like any other', () => {
  const r = bench1(feed({ hook: good }), arms(plugin()), dir()), run = r.read('t2-copy', 1); assert.equal(r.status, 0, r.log); assert.deepEqual(run.hooks, [{ name: 'SessionStart:startup', exit_code: 0, outcome: 'success' }]); assert.equal(run.check.pass, true)
  assert.deepEqual(bench1(feed(), ['--tasks', 't2'], dir()).read('t2-copy', 1).hooks, [])
})
test('the runner: a start hook that failed, or was never heard, aborts the run. three in a row end the batch with 7', () => {
  const bad = { exit_code: 1, outcome: 'error', stderr: 'Failed to run: EPERM' }, r = bench1(feed({ hook: bad, run: [LABEL, 'sleep 15'] }), [...arms(plugin()), '--runs', '5'], dir()), run = r.read('t2-copy', 1)
  assert.equal(run.aborted, true, r.log); assert.equal(run.reason, "the plugin's start hook failed: Failed to run: EPERM"); assert.ok(run.seconds < 10, 'ended before it costs'); assert.equal(r.status, 7); assert.match(r.log, /stopped: 3 runs in a row where the plugin's start hook failed/)
  const q = bench1(feed(), arms(plugin()), dir()).read('t2-copy', 1); assert.equal(q.reason, "the plugin's start hook failed: the session never told of it")
})
test('--dry tries the hook, and a hook that cannot run starts nothing', () => {
  const ok = bench1({}, [...arms(plugin()), '--dry'], dir()); assert.equal(ok.status, 0, ok.log); assert.match(ok.log, /hook_ok: SessionStart:startup exit 0, 19 characters/)
  for (const more of [['--dry'], []]) { const out = dir(), r = bench1(feed(), [...arms(plugin('echo broken >&2; exit 2')), ...more], out); assert.equal(r.status, 7, r.log); assert.match(r.log, /start hook failed in the run's own sandbox \(exit 2, broken\)/); assert.ok(!fs.existsSync(path.join(out, 'stock', 't2-copy')) && !fs.existsSync(path.join(out, 't2-copy'))) }
})
test('an edit to any file a race reads changes the hash of its tasks', () => {
  const root = path.join(tmp, 'h', 'bench'), from = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); fs.cpSync(from, root, { recursive: true, filter: f => !f.includes(`${path.sep}results`) })
  const hash = () => spawnSync(process.execPath, ['-e', `import(${JSON.stringify(path.join(root, 'run.mjs'))}).then(m => console.log(m.taskHash(m.allTasks()[0])))`], { encoding: 'utf8' }).stdout.trim(), first = hash(); assert.equal(first, taskHash(allTasks()[0]))
  for (const f of ['cost.mjs', 'memory.mjs', 'race.mjs', 'score.mjs']) { const at = path.join(root, f), was = fs.readFileSync(at); fs.appendFileSync(at, '\n'); assert.notEqual(hash(), first, f); fs.writeFileSync(at, was) }
})
test('a lane is told with the model it ran on, not with the name it was asked by', () => {
  const run = `d="$HOME/.claude/projects/$(pwd -P | sed 's/[^A-Za-z0-9]/-/g')"; s=$(basename "$d"/*.jsonl .jsonl); mkdir -p "$d/$s/subagents"; printf '%s\\n' '{"type":"assistant","timestamp":"2026-01-01T00:00:00Z","message":{"model":"claude-opus-5-6","content":[]}}' > "$d/$s/subagents/agent-a1.jsonl"; echo '{"agentType":"pstack:x"}' > "$d/$s/subagents/agent-a1.meta.json"`
  const r = bench1(feed({ run: [LABEL, run] }), ['--tasks', 't2'], dir()); assert.deepEqual(r.read('t2-copy', 1).agents.map(a => [a.type, a.model]), [['pstack:x', 'claude-opus-5-6']], r.log)
})
