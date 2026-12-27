// more than two arms: turn about, equal at the end, and one that is broken
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { schedule, saved, versionOf } from '../run.mjs'
import { plan } from '../race.mjs'
import { standIn, LABEL } from './stand-in.mjs'
const boxed = { skip: (process.platform === 'win32' && 'a bash script') || (process.platform !== 'darwin' && 'the runner starts nothing with no sandbox') }

const unix = { skip: process.platform === 'win32' && 'a bash script' }, NAMES = ['stock', 'flow', 'lean', 'lean3', 'lean4']
let tmp, race, bench1, plugin, sheet, seq = 0
const at = {}
before(() => {
  ({ tmp, race, bench1 } = standIn())
  plugin = path.join(tmp, 'plugin'); sheet = path.join(tmp, 'sheet.md'); fs.mkdirSync(path.join(plugin, 'skills', 'x'), { recursive: true }); fs.writeFileSync(path.join(plugin, 'skills', 'x', 'SKILL.md'), '# x\n'); fs.writeFileSync(sheet, 'feature: claude:opus@high\n')
  for (const n of NAMES.slice(1)) {
    const d = at[n] = path.join(tmp, 'repos', n), git = (...a) => execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a])
    for (const x of ['skills/cook', 'rules']) fs.mkdirSync(path.join(d, x), { recursive: true })
    fs.writeFileSync(path.join(d, 'skills/cook/SKILL.md'), `# cook\nthis is ${n}\n`); fs.writeFileSync(path.join(d, 'rules/RULES.md'), '# rules\n'); execFileSync('git', ['init', '-q', '-b', 'main', d]); git('add', '-A'); git('commit', '-q', '-m', n)
  }
  // a cut nobody committed is how these come
  fs.appendFileSync(path.join(at.lean, 'skills/cook/SKILL.md'), 'cut\n')
})
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const dir = () => { const d = path.join(tmp, `o${++seq}`); fs.mkdirSync(d); return d }
const flags = n => ['--arm', 'stock=bare', ...NAMES.slice(1, n).flatMap(x => ['--arm', `${x}=src:${at[x]}`]), '--pstack', plugin, '--pstack-models', sheet]
const text = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '')

test('the order turns each rep, with 4 arms and with 5: every arm is first, and in every other place, as often as it can be', () => {
  const tasks = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  for (const arms of [3, 4, 5]) for (const runs of [3, arms]) {
    const l = schedule({ tasks, arms, runs }), rows = Array.from({ length: l.length / arms }, (_, i) => l.slice(i * arms, (i + 1) * arms))
    assert.ok(rows.every(r => new Set(r.map(x => x.arm)).size === arms && new Set(r.map(x => `${x.task.id}${x.rep}`)).size === 1), 'the arms of a rep are side by side')
    for (let place = 0; place < arms; place++) { const n = Array(arms).fill(0); for (const r of rows.filter(r => r[0].task.id === 'a')) n[r[place].arm]++; assert.ok(Math.max(...n) - Math.min(...n) <= 1 && Math.max(...n) === Math.ceil(runs / arms), `${arms} arms, ${runs} runs, place ${place}: ${n}`) }
  }
})
test('4 arms in --dry: stock and 3 folders, the plugin and the sheet in each', () => {
  const d = bench1({}, [...flags(4), '--tasks', 't2,t3', '--runs', '3', '--dry'], path.join(tmp, 'never')), arms = d.stdout.split('\n').filter(l => l.startsWith('dry: ')).map(l => l.split(/[ ,]+/)[1])
  assert.equal(d.status, 0, d.log); assert.equal(arms.length, 24); for (const n of NAMES.slice(0, 4)) assert.equal(arms.filter(x => x === n).length, 6)
  assert.deepEqual([0, 8, 16].map(i => arms[i]), ['stock', 'flow', 'lean'], 'another one first in each rep'); assert.equal(new Set([...d.stdout.matchAll(/text ([0-9a-f]{16})/g)].map(m => m[1])).size, 4); assert.ok(!fs.existsSync(path.join(tmp, 'never')))
})
test('a race keeps the folders it was started with: an edit to one halfway changes nothing, and its name stays', unix, async () => {
  const out = dir(), was = versionOf(at.lean); assert.match(was, /^src@[0-9a-f]+\+dirty$/); fs.mkdirSync(path.join(out, '.race')); plan(out, [...flags(4), '--tasks', 't2'])
  const kept = /^lean=src:(.*)$/m.exec(text(path.join(out, '.race', 'first.args')))[1]; assert.ok(kept.startsWith(path.join(out, '.race'))); assert.equal(versionOf(kept), was); assert.ok(!fs.existsSync(path.join(kept, '.git')))
  // the same text as the folder it came from
  const dry = a => /bench: lean, (\S+), text (\w+) \((\d+) files/.exec(bench1({}, [...a, '--tasks', 't2', '--dry'], path.join(tmp, 'never')).stdout).slice(1); assert.deepEqual(dry(['--arm', 'stock=bare', '--arm', `lean=src:${kept}`]), dry(['--arm', 'stock=bare', '--arm', `lean=src:${at.lean}`]))
  const no = path.join(tmp, 'no-repo'); fs.mkdirSync(path.join(no, 'skills'), { recursive: true }); const r = await race({}, ['--arm', 'stock=bare', '--arm', `x=src:${no}`, '--tasks', 't2'], dir()).end; assert.equal(r.code, 2, r.log); assert.match(r.log, /has to be a git repo/)
})
test('4 arms through a race with a lost run on the way: each has the same count at the end, side by side', boxed, async () => {
  const out = dir(), r = await race({ 'just say Feed': [{ run: [LABEL], say: 'done', fails: 'API Error: overloaded', failing: 2 }] }, [...flags(4), '--tasks', 't2', '--runs', '2'], out).end
  assert.equal(r.code, 0, r.log); assert.match(r.log, /stop: done, nothing is left to run\. 8 runs count, 0 to go/); assert.match(r.log, /8 of 8 done/)
  for (const n of NAMES.slice(0, 4)) { const l = saved(path.join(out, n)); assert.deepEqual(l.filter(x => !x.aborted).map(x => x.rep).sort(), [1, 2], n); assert.ok(l.every(x => x.pstack_models && x.notice === l[0].notice)) }
  assert.match(text(path.join(out, 'two-arm.html')), /lean3/)
})
test('one arm of 4 that dies every time: the others get all of theirs, and the race ends instead of paying for it for ever', boxed, async () => {
  const out = dir(), die = 'if grep -qs "this is lean3" .claude/skills/cook/SKILL.md; then kill -9 $PPID; fi; true'
  const r = await race({ 'just say Feed': [{ run: [LABEL, die], say: 'done' }] }, [...flags(4), '--tasks', 't2', '--runs', '2'], out).end, good = n => saved(path.join(out, n)).filter(x => !x.aborted).length
  assert.equal(r.code, 4, r.log); assert.deepEqual(NAMES.slice(0, 4).map(good), [2, 2, 2, 0], r.log); assert.match(r.log, /stop: 3 tries in a row brought no new run: stopped: 3 runs in a row aborted/); assert.ok(saved(path.join(out, 'lean3')).length <= 16, `${saved(path.join(out, 'lean3')).length} runs of a dead arm`)
})
