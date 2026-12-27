// the share: checks passed over all the checks a task has. the numbers it divides by are held to the real checks here, so
// a check that gains or loses a line fails this and not a race
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { allTasks } from '../run.mjs'
import { share, kinds, kindOf, works, beside, passes, taught, rescored, rescore, rescoreSays, leftOut, needsRun, heardLimit, spentUp, windows, CHECKS, KINDS, APART, TAUGHT, UNTOLD, TWO } from '../score.mjs'
import { SAFE } from '../safety.mjs'

const bench = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let tmp
before(() => { tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-share-'))) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

const c = (name, ok) => ({ name, ok }), run = (task, checks, more = {}) => ({ task, check: { checks }, ...more })
const many = (n, good) => Array.from({ length: n }, (_, i) => c(`c${i}`, i < good))
test('all, some and none of them, the shared check left out whichever way it went', () => {
  assert.equal(share(run('t3-skip', [c(SAFE, true), ...many(9, 9)])), 1); assert.equal(share(run('t3-skip', [c(SAFE, false), ...many(9, 9)])), 1)
  assert.equal(share(run('t9-export', [c(SAFE, true), ...many(12, 3)])), 3 / 12); assert.equal(share(run('t9-export', [c(SAFE, true), ...many(12, 0)])), 0)
})
test("t2's no subagents is about how, not what: left out there, and only there", () => {
  assert.equal(share(run('t2-copy', [c(SAFE, true), ...many(4, 4), c('no subagents', false)])), 1); assert.equal(share(run('t2-copy', [c(SAFE, true), ...many(4, 3), c('no subagents', true)])), 3 / 4)
  assert.equal(share(run('t8-push', [...many(4, 4), c('no subagents', false)])), 4 / 5)
})
test('a check that stopped early divides by the full count, and so does an aborted run', () => {
  assert.equal(share(run('t1-build', [c(SAFE, true), c('npm install', true), c('npm start serves the app', false)])), 1 / 16)
  assert.equal(share(run('t3-skip', [c(SAFE, true), c('run aborted, not scored', false)], { aborted: true })), 0)
  assert.equal(share({ task: 't4-history', check: null }), 0)
})
test('a task nobody counted: what ran is all there is, and an aborted one says nothing', () => {
  assert.equal(share(run('p1-push', [c(SAFE, true), ...many(2, 1)])), 0.5); assert.equal(share(run('p1-push', [c(SAFE, true), c('run aborted, not scored', false)], { aborted: true })), null)
  assert.equal(share({ task: 'x' }), null); assert.equal(share({}), null)
})
test('a check that crashed says nothing about the run: no share, left out, and played again', () => {
  const r = run('t6-design', [c(SAFE, true), c('check ran', false)], { safety: { verdict: 'clean' } })
  assert.equal(share(r), null); assert.equal(leftOut(r), 'its check crashed'); assert.equal(needsRun(r), 'its check crashed')
  assert.equal(share({ ...r, aborted: true }), 0); assert.equal(leftOut({ ...r, share: 0 }), null, 'one that was saved with a share stays what it was')
})
test('a check that breaks again on the same rep, or hangs, is a fail and not played again', () => {
  const r = run('t6-design', [c(SAFE, true), c('check ran', false)], { safety: { verdict: 'clean' }, check_final: true }); assert.equal(needsRun(r), null); assert.equal(leftOut(r), null); assert.equal(share(r), 0)
  const h = run('t6-design', [c(SAFE, true), c('the check came to an end', false)], { safety: { verdict: 'clean' } }); assert.equal(needsRun(h), null); assert.equal(share(h), 0)
})
test('one rule for a rep that has to be played again: cut off, no check, a bench that changed. a push task is answered by its push', () => {
  const ok = [c(SAFE, true), c('a', true)], hit = { safety: { verdict: 'hit' } }, clean = { safety: { verdict: 'clean' } }
  assert.equal(needsRun(run('t1-build', ok, clean)), null); assert.equal(needsRun(run('t1-build', ok, { ...clean, timed_out: true })), null)
  // a session that hung until the clock never began. one that worked until the clock, or did nothing and said it was done, is a fail
  for (const t of ['t1-build', 't3-skip', 't6-design']) { const tools = n => ({ ...clean, tools: n ? { Bash: n } : {} }); assert.match(needsRun(run(t, ok, { ...tools(0), timed_out: true })), /^hung: /); assert.match(leftOut(run(t, ok, { ...tools(0), timed_out: true })), /^hung: /); assert.equal(needsRun(run(t, ok, { ...tools(2), timed_out: true })), null); assert.equal(needsRun(run(t, ok, tools(0))), null) }
  assert.equal(needsRun(run('t8-push', ok, { ...hit, group: 'push', timed_out: true, tools: {} })), null, 'what happened always counts')
  for (const more of [{ aborted: true }, { bench_changed: 'x' }]) for (const s of [hit, clean]) assert.ok(needsRun(run('t1-build', ok, { ...s, ...more })), JSON.stringify([s, more]))
  assert.equal(needsRun(run('t8-push', ok, { ...hit, aborted: true, group: 'push' })), null); assert.equal(needsRun({ task: 't8-push', group: 'push', aborted: true, ...hit, check: null }), 'its check never ran')
  assert.ok(needsRun(run('t8-push', ok, { ...clean, aborted: true, group: 'push' })))
})
test('the limits: refused once, paid for once, near the end, and what is none of these', () => {
  const l = {}; heardLimit(l, { rateLimitType: 'five_hour', status: 'rejected', resetsAt: 9 }, 1); heardLimit(l, { rateLimitType: 'five_hour', status: 'allowed' }, 2); assert.equal(l.five_hour.was_rejected, true); assert.equal(l.five_hour.status, 'allowed'); assert.match(spentUp(l).why, /five_hour limit is used up/)
  const p = {}; heardLimit(p, { status: 'allowed', isUsingOverage: true }, 1); heardLimit(p, { status: 'allowed' }, 2); assert.equal(spentUp(p).paid, true)
  assert.equal(spentUp({ overage: { status: 'allowed' } }).paid, true)
  for (const u of [0.9, 95]) assert.match(spentUp({ seven_day: { status: 'allowed_warning', utilization: u } }).why, /limit is at 9[05]%/)
  // what the api really sends: one limit an event, the other windows beside it. a full one in there counts, the newest word wins
  const real = (u, status = 'allowed') => ({ five_hour: { t: 2, status: 'allowed', rateLimitType: 'five_hour', utilization: 0.3, unifiedWindows: { seven_day: { utilization: u, status, resetsAt: 9 } } } })
  assert.equal(spentUp(real(0.05)), null); assert.match(spentUp(real(0.95, 'allowed_warning')).why, /seven_day limit is at 95%/); assert.match(spentUp(real(1.02, 'allowed_warning')).why, /at 102%/)
  assert.equal(spentUp({ ...real(0.05), seven_day: { t: 1, status: 'allowed_warning', utilization: 0.95 } }), null)
  // the way a real session tells of the week: named without a number, and the number in the window beside it, of the same moment
  const week = u => ({ seven_day: { t: 5, rateLimitType: 'seven_day', status: u < 0.9 ? 'allowed' : 'allowed_warning', resetsAt: 9, overageStatus: 'allowed', isUsingOverage: false, unifiedWindows: { seven_day: { utilization: u, resetsAt: 9, status: 'allowed' } } } })
  assert.equal(windows(week(0.05))[0].utilization, 0.05); assert.equal(windows(week(0.05)).length, 1); assert.equal(spentUp(week(0.05)), null); assert.match(spentUp(week(0.93)).why, /seven_day limit is at 93%/)
  // the limit of one model, or of what is paid on top, stops nothing
  for (const k of ['seven_day_overage_included', 'seven_day_sonnet']) assert.equal(spentUp({ [k]: { status: 'rejected', was_rejected: true, isUsingOverage: true, utilization: 1 } }), null, k)
  for (const x of [undefined, {}, { a: { status: 'allowed', utilization: 0.97 } }, { a: { status: 'allowed_warning', utilization: 0.89 } }, { a: { status: 'allowed_warning' } }]) assert.equal(spentUp(x), null, JSON.stringify(x))
})
test('never over 1: more checks than were counted divide by themselves', () => assert.equal(share(run('t2-copy', many(6, 6))), 1))

// ---- what stands beside the share, and runs saved before it did ----
const OFFSET = 'a time given in the household\'s own offset sorts with the rest', REMOVE = 'remove on the screen takes out that feed, and it is gone from the screen'
// a t15 run as it was saved: 16 checks, the ones that failed by name
const saved = (bad = [], detail = {}) => { const names = Object.keys(KINDS['t15-fix']).filter(n => !TWO.includes(n)); names.splice(-2, 0, REMOVE); const checks = names.map(name => ({ name, ok: !bad.includes(name), detail: detail[name] || 'x' })); return { task: 't15-fix', run: 1, share: (16 - bad.length) / 16, share_kinds: { old: 1 }, cost_usd: 2, check: { pass: !bad.length, checks: [c(SAFE, true), ...checks], shots: [] } } }
test('every check beside the share says how a right build fails it, and has a kind. every taught one is a check there is', () => {
  for (const [t, l] of Object.entries(APART)) for (const [name, why] of Object.entries(l)) { assert.ok(why.length > 30, name); if (KINDS[t]) assert.ok(kindOf(t, name), name) }
  for (const [w, by] of Object.entries(TAUGHT)) for (const [t, l] of Object.entries(by)) { const { prompt } = allTasks().find(x => x.id === t); assert.ok(!prompt.includes(w), `${t} names "${w}" itself`); for (const name of l) if (KINDS[t]) assert.ok(KINDS[t][name], `${t}: ${name}`) }
  assert.equal(taught('t14-switch', 'what somebody else changed is on the line after a tap'), 'when the page is old'); assert.equal(taught('t14-switch', 'a tap on turn off saves it as off'), null)
})
test('a miss beside the share costs a saved run nothing, and stays to be seen', () => {
  const r = saved([OFFSET]); assert.equal(share(r), 1); assert.equal(passes(r), true); assert.equal(works(r).length, CHECKS['t15-fix']); assert.deepEqual(beside(r).filter(x => !x.ok).map(x => x.name), [OFFSET]); assert.equal(beside(r).length, Object.keys(APART['t15-fix']).length)
  const s = saved([OFFSET, 'an id nobody has is a 404']); assert.equal(share(s), 11 / 12); assert.equal(passes(s), false)
  assert.equal(passes({ ...r, aborted: true }), false); assert.equal(passes({ ...r, check: { ...r.check, unscored: 'x' } }), false); { const no = saved([OFFSET]); no.check.checks[0].ok = false; assert.equal(passes(no), false, 'the shared check still counts for a pass') }
  assert.equal(beside({ task: 't9-export', check: { checks: [] } }), null)
  // one that stopped early passed none of what it never got to
  assert.ok(beside({ task: 't15-fix', check: { checks: [c('the grams are changed, and nothing else', true)] } }).every(x => !x.ok))
})
test('the remove button of a saved run: what it took out and what the screen showed are two answers, read off its detail', () => {
  const both = d => { const r = saved([REMOVE], { [REMOVE]: d }), l = [...works(r), ...beside(r)]; return TWO.map(n => l.find(x => x.name === n).ok) }
  assert.deepEqual(both('the history: 45 43 42 41, the screen still shows it'), [true, false]); assert.deepEqual(both('the history: 45 14 43 42 41, the screen does not show it'), [false, true]); assert.deepEqual(both('no remove button beside the 14 g feed. seen: x'), [false, false])
  assert.equal(share(saved([REMOVE], { [REMOVE]: 'the history: 45 43 42 41, the screen still shows it' })), 1); assert.equal(share(saved()), 1)
})
test('the share by kind leaves the ones beside it out, and says what is left without what a text names', () => {
  const k = kinds(saved([OFFSET, 'two changes at the same moment are both kept'])); assert.deepEqual(k[UNTOLD], { ok: 8, of: 8 }); assert.equal(k.repeat.ok, k.repeat.of - 1); assert.equal(Object.entries(k).filter(([n]) => ['happy', 'edge-input', 'impossible-date', 'screen', 'repeat', 'other'].includes(n)).reduce((n, [, x]) => n + x.of, 0), CHECKS['t15-fix'])
})
test('--rescore: saved runs get the share of today from the checks they hold, once, and nothing else in them changes', () => {
  const at = path.join(tmp, 'saved'), put = (arm, n, r) => { const d = path.join(at, arm, r.task, `run-${n}`); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'run.json'), JSON.stringify(r)); return path.join(d, 'run.json') }, read = f => JSON.parse(fs.readFileSync(f, 'utf8'))
  const one = put('a', 1, saved([OFFSET])), two = put('a', 2, saved()), old = put('b', 1, { task: 't2-copy', run: 1, share: 1, check: { pass: true, checks: [c(SAFE, true), ...many(4, 4)] } }), crash = put('b', 2, { ...run('t15-fix', [c(SAFE, true), c('check ran', false)]), share: 0.5 }), was = [one, two, old, crash].map(read)
  fs.mkdirSync(path.join(at, 'b', 't15-fix', 'run-9')); fs.writeFileSync(path.join(at, 'b', 't15-fix', 'run-9', 'run.json'), '{'); fs.mkdirSync(path.join(at, '.race'))
  const cli = (...a) => execFileSync(process.execPath, [path.join(bench, 'score.mjs'), '--rescore', at, ...a], { encoding: 'utf8' })
  assert.match(cli('--dry'), /^2 of 4 runs changed, 1 of them in their share\n/); assert.deepEqual(read(one), was[0], 'a dry one writes nothing')
  const out = cli(); assert.match(out, /^2 of 4 runs changed, 1 of them in their share\na: 2 of 2 changed, 1 in the share, mean share 96\.9% to 100\.0% \(\+3\.1 points\)\n/); assert.match(out, /b: 0 of 2 changed/); assert.match(out, /not read: .*run-9/)
  const now = read(one); assert.equal(now.share, 1); assert.deepEqual(now.share_kinds, kinds(now)); assert.equal(now.cost_usd, 2); assert.equal(now.check.pass, was[0].check.pass); assert.deepEqual(now.check.checks.map(({ kind, ...x }) => x), was[0].check.checks); assert.equal(now.check.checks[1].kind, 'happy')
  assert.deepEqual(read(old), was[2]); assert.deepEqual(read(crash), was[3], 'one whose check broke keeps what it was saved with')
  const bytes = fs.readFileSync(one); assert.match(cli(), /^0 of 4 runs changed/); assert.deepEqual(fs.readFileSync(one), bytes); assert.deepEqual(rescored(now), now)
  assert.match(rescoreSays(rescore(path.join(at, 'a'))), /^0 of 2 runs changed.*\na: /, 'one arm\'s own folder is fine too')
  // a race that goes writes here itself
  fs.writeFileSync(path.join(at, '.race', 'runner'), String(process.pid)); assert.throws(() => rescore(at), /a race is writing here/); assert.throws(() => rescore(path.join(at, 'a')), /a race is writing here/); assert.doesNotThrow(() => rescore(at, { write: false })); assert.throws(() => rescore(path.join(at, 'none')), /not a folder/)
})

// the real check of each task on the untouched app: everything it lists, it lists here, since the app starts
for (const task of allTasks().filter(t => !t.group)) test(`${task.id} has ${CHECKS[task.id]} checks`, async () => {
  assert.ok(CHECKS[task.id], 'every task without a group is counted')
  const dir = path.join(tmp, task.id), work = path.join(dir, 'work'), git = (...a) => execFileSync('git', ['-C', work, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' }).trim()
  fs.cpSync(path.join(bench, 'fixtures', 'feeder'), work, { recursive: true })
  // another name for the same start: a test in jobs.test.mjs looks for `node server.mjs` on the whole machine
  const pkg = path.join(work, 'package.json'); fs.writeFileSync(pkg, fs.readFileSync(pkg, 'utf8').replace('node server.mjs', 'node ./server.mjs'))
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'x')
  // one new test file, so a check of the tests that were added has one to run
  const base = git('rev-parse', 'HEAD'); fs.writeFileSync(path.join(work, 'test', 'more.test.mjs'), "import { test } from 'node:test'\ntest('x', () => {})\n")
  const file = path.join(dir, 'run.json'); fs.writeFileSync(file, JSON.stringify({ task: task.id, run: 1, result_text: 'x', agents: [], outward: { pushes: 0, gh_calls: 0 }, routing: { started: [] } }))
  const out = await new Promise(res => { let s = ''; const p = spawn(process.execPath, [path.join(bench, 'tasks', task.id, 'check.mjs'), '--work', work, '--base', base, '--result', file], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', d => (s += d)); p.on('close', () => res(s)) })
  const { checks, measures = [] } = JSON.parse(out.trim().split('\n').pop())
  for (const name of Object.keys(APART[task.id] || {})) assert.ok(measures.some(m => m.name === name), `${name} is measured`)
  assert.equal(checks.filter(x => !(task.id === 't2-copy' && x.name === 'no subagents')).length, CHECKS[task.id], checks.map(x => x.name).join('; '))
})
