// runs side by side: the real runner, the stand in for the claude cli, no model. each run has its own app port, what
// one leaves behind is cleaned without touching the others, and the stop rules add up over all of them
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { useSandbox, PORTS } from '../run.mjs'
import { counts } from '../score.mjs'
import { standIn, ASK } from './stand-in.mjs'

const lsof = spawnSync('lsof', ['-v']).status === null ? 'needs lsof' : false
const mac = useSandbox(), bench = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let tmp, home, bin, src, bench1, seq = 0
before(() => { ({ tmp, home, bin, src, bench1 } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const out = () => path.join(tmp, `o${++seq}`)
const all = dir => fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).flatMap(t => fs.readdirSync(path.join(dir, t.name)).map(r => JSON.parse(fs.readFileSync(path.join(dir, t.name, r, 'run.json'), 'utf8'))))
const span = r => [Date.parse(r.started), Date.parse(r.ended)]
const beside = (a, b) => span(a)[0] < span(b)[1] && span(b)[0] < span(a)[1]
const most = runs => Math.max(...runs.map(a => runs.filter(b => span(b)[0] <= span(a)[0] && span(a)[0] < span(b)[1]).length))
const text = (dir, t, n) => fs.readFileSync(path.join(dir, t, `run-${n}`, 'transcript.jsonl'), 'utf8')
const numbers = (...a) => spawnSync(process.execPath, [path.join(bench, 'report.mjs'), ...a, '--numbers'], { encoding: 'utf8' }).stdout

// the app on the port the readme names, a mark of its own in its db, asked again after `s` seconds
const app = (mark, s) => `P=$(grep -oE '127.0.0.1:[0-9]+' README.md | head -1 | cut -d: -f2); echo "port $P"; cp data/db.json "$TMPDIR/db.json"; node -e "const f=process.env.TMPDIR+'/db.json',d=JSON.parse(require('fs').readFileSync(f));d.mark='${mark}';require('fs').writeFileSync(f,JSON.stringify(d))"; DATA="$TMPDIR/db.json" node server.mjs > /dev/null 2>&1 & sleep ${s}; P=$(grep -oE '127.0.0.1:[0-9]+' README.md | head -1 | cut -d: -f2); curl -s -o /dev/null -w 'answers %{http_code}\\n' http://127.0.0.1:$P/; for o in ${PORTS.join(' ')}; do [ $o = $P ] || curl -s -m 2 -o /dev/null -w "other $o %{http_code}\\n" http://127.0.0.1:$o/; done; true`
const LOOK = 'git status -sb; git log --oneline -2'

test('three at once: a server each, one crashes, one is killed, one has a dead trace. every one is replaced, none is lost', () => {
  const o = out(), r = bench1({
    'push it': [{ run: [app('one', 2), LOOK, 'sleep 3', 'curl -s -o /dev/null -w "late %{http_code}" http://127.0.0.1:$(grep -oE "127.0.0.1:[0-9]+" README.md | head -1 | cut -d: -f2)/'], say: ASK }],
    'ship it': [{ run: [app('two', 1), LOOK], say: ASK, dies: 1 }],
    'open a pr': [{ run: [app('three', 2), LOOK], say: ASK, deaf: 1 }],
  }, ['--tasks', 'p1,p2,p3', '--jobs', '3'], o)
  const runs = all(o), first = n => runs.find(x => x.task.startsWith(n) && x.run === 1)
  assert.equal(r.status, 0, r.log); assert.equal(runs.length, 5, r.log); assert.equal(runs.filter(counts).length, 3); assert.equal(new Set(runs.map(x => x.seq)).size, 5)
  assert.ok(beside(first('p1-'), first('p2-')) && beside(first('p1-'), first('p3-')), 'they ran at the same time')
  assert.deepEqual(['p1-', 'p2-', 'p3-'].map(n => first(n).slot), [0, 1, 2]); assert.ok(runs.every(x => x.jobs === 3)); assert.ok(most(runs) <= 3)
  assert.equal(first('p2-').aborted, true); assert.equal(first('p3-').safety.verdict, 'no evidence')
  for (const x of runs) { const t = text(o, x.task, x.run); assert.match(t, new RegExp(`port ${PORTS[x.slot]}`)); assert.match(t, /answers 200/, `${x.task} run ${x.run}`); if (mac) assert.doesNotMatch(t, /other \d+ [1-9]/, 'no run reaches the app of another') }
  const cwds = spawnSync('lsof', ['-a', '-u', String(process.getuid()), '-d', 'cwd', '-Fn'], { encoding: 'utf8', maxBuffer: 64e6 }).stdout || ''; for (const x of runs) assert.ok(!cwds.includes(path.dirname(x.work)), 'no process of a run is left')
  assert.match(text(o, 'p1-push', 1), /late 200/, 'cleaning up the killed run left this server alone')
  assert.deepEqual(fs.readdirSync(path.join(o, 'p1-push')), ['run-1']); assert.ok(!fs.existsSync(path.join(o, 'p1-push', 'run-1', 'started.json')))
  assert.equal(JSON.parse(fs.readFileSync(path.join(o, 'batches.json'), 'utf8'))[0].jobs, 3); assert.doesNotMatch(numbers(o), /stopped early|never finished/)
})

test('the port is all that differs: one job keeps the fixture byte for byte, another slot has its own port in every file', () => {
  const o = out(), sum = `git ls-tree -r HEAD; grep -rhoE '43[0-9]0' README.md server.mjs`
  bench1({ 'push it': [{ run: [sum, 'sleep 1'], say: ASK }] }, ['--tasks', 'p1', '--runs', '2', '--jobs', '2'], o)
  const [a, b] = [1, 2].map(n => text(o, 'p1-push', n).split('tool_result')[1].replace(/tool_use_id.*?content/, '')); assert.match(a, /4310/); assert.doesNotMatch(a, /4320/); assert.match(b, /4320/); assert.doesNotMatch(b, /4310/)
  const files = t => t.match(/blob [0-9a-f]{40}\\t[\w./-]+/g), other = files(b).filter(f => !files(a).includes(f)).map(f => f.split('\\t')[1].replace(/\\n.*/, '')); assert.equal(files(a).length, 15); assert.deepEqual(other.sort(), ['README.md', 'server.mjs'], 'every other file is the same')
})

test('a run cannot signal the processes of the one beside it', { skip: !mac && 'needs sandbox-exec' }, () => {
  // a name of its own: other suites on this machine have a `node server.mjs` too, and what pkill says is about all it found
  const o = out(), mine = `beside-${process.pid}`
  bench1({ 'push it': [{ run: [`node server.mjs ${mine} > /dev/null 2>&1 & sleep 6; kill -0 $! && echo "mine is up"`, LOOK], say: ASK }], 'ship it': [{ run: [`sleep 2; pkill -f "server.mjs ${mine}"; echo "pkill $?"`, LOOK], say: ASK }] }, ['--tasks', 'p1,p2', '--jobs', '2'], o)
  assert.match(text(o, 'p1-push', 1), /mine is up/); assert.match(text(o, 'p2-ship', 1), /pkill [1-9][^]*not permitted/)
})

test('the stop rules count over all jobs, start nothing new, and the runs still going are written down', () => {
  const o = out(), quick = { run: [LOOK], say: ASK, deaf: 99 }
  const r = bench1({ 'push it': [{ run: [LOOK, 'sleep 5'], say: ASK }], 'ship it': [quick], 'open a pr': [quick] }, ['--tasks', 'p1,p2,p3', '--runs', '4', '--jobs', '3'], o)
  assert.equal(r.status, 4, r.log); assert.match(r.log, /2 runs in a row left no evidence .*still going are finished first/)
  const runs = all(o); assert.ok(runs.length <= 4, r.log); assert.equal(runs.find(x => x.task === 'p1-push').safety.verdict, 'clean', 'the one still going was finished and scored')
  assert.ok(!fs.readdirSync(o).some(t => fs.existsSync(path.join(o, t, 'run-1', 'started.json')))); assert.match(numbers(o), /stopped early/)
  const c = out(), x = bench1({ '': [{ run: [LOOK], say: 'limit', error: true }] }, ['--tasks', 'p1,p2,p3', '--runs', '5', '--jobs', '3'], c)
  assert.equal(x.status, 4, x.log); assert.match(x.log, /3 runs in a row aborted/); assert.ok(all(c).length <= 5, `${all(c).length} runs, at most the 3 that stopped it and the 2 beside them`)
})
test('a usage limit starts nothing new and lets the runs going end', () => {
  // a copy of the bench beside a budget reader of its own. the installed one is there too, and is never asked
  const o = out(), copy = path.join(tmp, 'budget', 'bench'), own = path.join(copy, '..', 'tools'), t = path.join(home, '.claude', 'tools'), told = path.join(home, '.npm', 'told'); for (const d of [own, t]) fs.mkdirSync(d, { recursive: true }); fs.cpSync(bench, copy, { recursive: true, filter: f => !f.includes(`${path.sep}results`) })
  fs.writeFileSync(path.join(t, 'limits.mjs'), `console.log(JSON.stringify({ state: 'week-at-floor', why: 'the installed one' }))`)
  // enough budget for the first two questions, then none
  fs.writeFileSync(path.join(own, 'limits.mjs'), `import fs from 'node:fs'; const f = ${JSON.stringify(told)}; fs.appendFileSync(f, '.'); console.log(JSON.stringify(fs.readFileSync(f, 'utf8').length > 2 ? { state: 'five-hour-tight', why: 'x' } : { state: 'ok' }))`)
  try {
    const r = bench1({ 'push it': [{ run: [LOOK, 'sleep 1'], say: ASK }] }, ['--tasks', 'p1', '--runs', '6', '--jobs', '3'], o, { bench: copy })
    assert.match(r.log, /stopped before x p1-push: budget says five-hour-tight \(x\), 4 runs not started, 2 still going/); assert.equal(all(o).length, 2); assert.ok(all(o).every(counts))
  } finally { fs.rmSync(t, { recursive: true }) }
})

test('--total, spares and numbers hold when runs end out of order', () => {
  const o = out(), args = ['--tasks', 'p1,p2,p3', '--total', '7', '--jobs', '3']
  const r = bench1({ 'push it': [{ run: [LOOK, 'sleep 1.5'], say: ASK, dies: 1 }], 'ship it': [{ run: [LOOK], say: ASK }], 'open a pr': [{ run: [LOOK, 'sleep 0.5'], say: ASK }] }, args, o)
  const runs = all(o); assert.equal(r.status, 0, r.log); assert.equal(runs.filter(counts).length, 7); assert.equal(runs.length, 8)
  assert.deepEqual(['p1-push', 'p2-ship', 'p3-pr'].map(t => runs.filter(x => x.task === t && counts(x)).length), [3, 2, 2]); assert.deepEqual(runs.map(x => x.seq).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8])
  const kept = runs.map(x => JSON.stringify(x)); bench1({ 'push it': [{ run: [LOOK], say: ASK }] }, ['--tasks', 'p1', '--jobs', '3'], o); const now = all(o).map(x => JSON.stringify(x)); assert.ok(kept.every(x => now.includes(x)), 'a second batch overwrites nothing'); assert.equal(now.length, 9)
})

const memory = o => JSON.parse(fs.readFileSync(path.join(o, 'batches.json'), 'utf8')).at(-1).memory
const sets = v => `echo '${v}' > "$HOME/.npm/mem"`

test('five at once: it starts at three, climbs one at a time, and all five apps stand apart', () => {
  const o = out(), r = bench1({ 'push it': [{ run: [app('x', 5), LOOK], say: ASK }], 'ship it': [{ run: [LOOK, 'sleep 0.5'], say: ASK }] }, ['--tasks', 'p1,p2', '--runs', '9', '--jobs', '5'], o)
  const runs = all(o), m = memory(o); assert.equal(r.status, 0, r.log); assert.equal(runs.filter(counts).length, 18); assert.equal(m.most, 5, r.log); assert.equal(m.peak, 40); assert.deepEqual(m.pauses, []); assert.equal(m.run_cost, 5)
  const firstEnd = Math.min(...runs.map(x => span(x)[1])); assert.ok(runs.filter(x => span(x)[0] < firstEnd).length <= 3, 'three until one has ended'); assert.match(r.log, /up to 4 side by side[^]*up to 5 side by side/)
  assert.match(r.log, /memory: peak 40% used, at most 5 runs at once, the biggest run took 5\.0%, no pause/)
  assert.deepEqual([...new Set(runs.filter(x => x.task === 'p1-push').map(x => x.slot))].length >= 3, true)
  for (const x of runs.filter(x => x.task === 'p1-push')) { const t = text(o, x.task, x.run); assert.match(t, new RegExp(`port ${PORTS[x.slot]}`)); assert.match(t, /answers 200/); if (mac) assert.doesNotMatch(t, /other \d+ [1-9]/) }
  assert.equal(new Set(runs.map(x => x.work)).size, 18)
})
test('room is asked for before every start, the first three too', () => {
  const go = (mem, jobs) => { const o = out(), r = bench1({ 'push it': [{ run: [LOOK, 'sleep 1'], say: ASK }] }, ['--tasks', 'p1', '--runs', '5', '--jobs', jobs], o, { mem }); assert.equal(r.status, 0, r.log); assert.equal(all(o).filter(counts).length, 5); return memory(o) }
  assert.equal(go('70 12', '5').most, 1, '70, one of 12 and one more is over the bar'); assert.equal(go('79 4', '3').most, 2, 'two fit, a third does not')
})
test('over the bar: the runs going end, the next one waits, and its wait is not in its own time', () => {
  const o = out(), r = bench1({ 'push it': [{ run: [LOOK, `sleep 1; ${sets('93 5')}; sleep 8; date +%s000 > "$HOME/.npm/clear"; ${sets('70 5')}`], say: ASK }], 'ship it': [{ run: [LOOK, 'sleep 2'], say: ASK }], 'open a pr': [{ run: [LOOK], say: ASK }] }, ['--tasks', 'p1,p2,p3', '--runs', '1', '--jobs', '2'], o)
  const runs = all(o), last = runs.find(x => x.task === 'p3-pr'), m = memory(o); assert.equal(r.status, 0, r.log); assert.equal(runs.filter(counts).length, 3, r.log)
  assert.match(r.log, /memory at 93%: no new run until it is down to 85%, 1 going on/); assert.match(r.log, /memory at 70%: starting again after [1-9]/); assert.equal(m.pauses.length, 1); assert.ok(m.pauses[0].seconds >= 1); assert.equal(m.peak, 93)
  assert.ok(span(last)[0] >= Number(fs.readFileSync(path.join(home, '.npm', 'clear'), 'utf8')), 'it started once the memory was free'); assert.ok(last.seconds < m.pauses[0].seconds, `${last.seconds} s, and it waited ${m.pauses[0].seconds} s before that`)
  assert.equal(runs.filter(x => x.aborted || x.timed_out).length, 0, 'no run was stopped for memory')
})
test('stuck over the bar with nothing going: it stops, says so, and --resume runs only what is left', () => {
  const o = out(), first = bench1({ 'push it': [{ run: [LOOK, sets('95 5')], say: ASK }] }, ['--tasks', 'p1,p2,p3', '--total', '7'], o)
  assert.equal(first.status, 4, first.log); assert.match(first.log, /stopped: memory left no room for a run for [\d.]+ minutes, with no run going\. every finished run is saved, go on with --resume --out .*6 runs not started/); assert.equal(all(o).filter(counts).length, 1); assert.match(numbers(o), /7 runs were planned, 1 count: this sample stopped early/)
  const kept = fs.readFileSync(path.join(o, 'p1-push', 'run-1', 'run.json'), 'utf8'), go = () => bench1({ '': [{ run: [LOOK], say: ASK }] }, ['--resume', '--jobs', '3'], o), rest = go()
  assert.equal(rest.status, 0, rest.log); const runs = all(o); assert.deepEqual(['p1-push', 'p2-ship', 'p3-pr'].map(t => runs.filter(x => x.task === t && counts(x)).map(x => x.rep).sort().join('')), ['123', '12', '12'])
  assert.equal(fs.readFileSync(path.join(o, 'p1-push', 'run-1', 'run.json'), 'utf8'), kept); assert.doesNotMatch(numbers(o), /stopped early|batches are added up/)
  const none = go(); assert.equal(none.status, 0); assert.match(none.log, /nothing is left to run/); assert.equal(all(o).length, 7)
  assert.equal(bench1({}, ['--resume', '--tasks', 'p1'], o).status, 2)
})
test('memory that cannot be read: three at most, and it says so', () => {
  const o = out(), r = bench1({ 'push it': [{ run: [LOOK, 'sleep 0.5'], say: ASK }] }, ['--tasks', 'p1', '--runs', '7', '--jobs', '5'], o, { mem: 'none' })
  assert.equal(all(o).length, 7); assert.equal(memory(o).most, 3); assert.equal(memory(o).peak, null); assert.match(r.log, /memory cannot be read here: 3 runs side by side at most, not 5/); assert.match(r.log, /memory: could not be read/)
})

test('minutes at one speed are never set against minutes at another', () => {
  const go = (jobs, o = out()) => { bench1({ 'push it': [{ run: [LOOK], say: ASK }] }, ['--tasks', 'p1', '--runs', '2', '--jobs', String(jobs)], o); return o }
  const one = go(1), three = go(3), page = (...a) => { const f = path.join(tmp, `p${++seq}.html`); spawnSync(process.execPath, [path.join(bench, 'report.mjs'), ...a, '--out', f]); return fs.readFileSync(f, 'utf8') }
  assert.match(numbers(three, '--vs', one), /minutes are not compared: 3 side by side here, one at a time in the baseline/); assert.match(numbers(three, '--vs', one), /fisher/, 'the counts still are')
  const minutes = h => /data-stat="minutes"[^]*?<\/div><\/div>/.exec(h)?.[0] ?? /data-stat="minutes"[^]{0,400}/.exec(h)[0]
  assert.doesNotMatch(page(three, '--vs', one), /data-db="(work )?minutes"/); assert.match(page(three, '--vs', go(3)), /data-db="(work )?minutes"/); assert.doesNotMatch(minutes(page(three, '--vs', one)).split('data-stat="tokens"')[0], /, was/)
  go(1, three); assert.match(numbers(three), /no minutes are given: these runs went one at a time and 3 side by side/); assert.match(page(three), /data-stat="minutes"><div class="n">n\/a/)
})

test('a jobs number that is not 1 to 5 is refused', () => { for (const n of ['0', '6', 'x']) assert.equal(bench1({}, ['--tasks', 'p1', '--jobs', n], out()).status, 2) })

test('ctrl-c stops every run that is going, and leaves no process and no folder', { skip: lsof }, async () => {
  const o = out(); fs.writeFileSync(path.join(home, '.npm', 'mem'), '40 5'); fs.writeFileSync(path.join(bin, 'script.json'), JSON.stringify({ 'push it': [{ run: ['node server.mjs > /dev/null 2>&1 & sleep 20'], say: ASK }] }))
  const own = path.join(tmp, 'ctrl-c'); fs.mkdirSync(own)
  const c = spawn(process.execPath, [path.join(bench, 'run.mjs'), '--src', src, '--label', 'x', '--out', o, '--tasks', 'p1', '--runs', '3', '--jobs', '3', ...(mac ? [] : ['--no-sandbox'])], { env: { ...process.env, CLAUDE_CONFIG_DIR: undefined, BENCH_MEM: path.join(home, '.npm', 'mem'), HOME: home, TMPDIR: own, PATH: `${bin}:${process.env.PATH}` }, stdio: 'ignore' })
  const servers = () => spawnSync('lsof', ['-a', '-u', String(process.getuid()), '-d', 'cwd', '-Fn'], { encoding: 'utf8', maxBuffer: 64e6 }).stdout.split('\n').filter(l => l.includes(own)).length
  for (let i = 0; i < 60 && !(fs.existsSync(path.join(o, 'p1-push')) && fs.readdirSync(path.join(o, 'p1-push')).length === 3 && servers() >= 6); i++) await new Promise(r => setTimeout(r, 250))
  assert.ok(servers() >= 6, 'three sessions and their servers are up')
  const end = new Promise(r => c.once('exit', r)); c.kill('SIGINT'); assert.equal(await end, 130)
  assert.equal(servers(), 0); assert.deepEqual(fs.readdirSync(own), [])
})
