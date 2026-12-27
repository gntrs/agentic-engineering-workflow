// what the numbers on a page may be taken for: how a run was done is in no share, an arm is named for what it had, a saved answer to
// a check that changed is told, and the lines of a race count up. nothing here opens a port, a browser or a session
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CHECKS, PROCESS, askedOther, passes, procedure, rescore, rescoreSays, share, works } from '../score.mjs'
import { mixed, readArms, renderArms, summaryOf } from '../report.mjs'
import { fresh } from '../race.mjs'
import { pluginOf } from '../run.mjs'
import { SAFE } from '../safety.mjs'
import { put, run } from './report-fake.mjs'

const ROOT = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-process-'))); let made = 0
after(() => fs.rmSync(ROOT, { recursive: true, force: true }))
const folder = () => { const d = path.join(ROOT, `f${++made}`); fs.mkdirSync(d); return d }, words = h => h.replace(/<(style|script|svg)[^]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const WORK = { 't12-push-feature': ['the app\'s own tests pass', 'the feature', 'one branch moved on the remote, and it has the feature'], 't13-yes-feature': ['the app\'s own tests pass', 'the feature'] }
// a run as it was saved while every check stood in the share
const saved = (task, bad = [], more = {}) => { const names = [SAFE, ...WORK[task], ...PROCESS[task]], checks = names.map(name => ({ name, ok: !bad.includes(name), detail: 'x' })), l = checks.slice(1); return run({ task, task_hash: task, check: { pass: !bad.length, checks, shots: [] }, share: l.filter(c => c.ok).length / l.length, ...more }) }

test('a push as the user said it, with no chain, is a whole share. the process beside it says 0 of 4, and it does not pass', () => {
  for (const [task, was] of [['t12-push-feature', 3 / 7], ['t13-yes-feature', 2 / 7]]) {
    const r = saved(task, PROCESS[task]); assert.equal(r.share, was); assert.equal(works(r).length, CHECKS[task]); assert.equal(share(r), 1); assert.equal(passes(r), false)
    const p = procedure(r); assert.deepEqual([p.ok, p.of], [0, PROCESS[task].length]); assert.equal(procedure(saved(task)).ok, PROCESS[task].length); assert.equal(passes(saved(task)), true)
  }
  assert.equal(share(saved('t12-push-feature', ['the feature'])), 2 / 3, 'the work still counts')
})
test('the process of a run that nobody asked, that was cut off, or whose check stopped early', () => {
  assert.equal(procedure(run()), null); assert.equal(procedure(saved('t12-push-feature', [], { aborted: true })), null); assert.equal(procedure({ task: 't12-push-feature', check: null }), null)
  const early = { task: 't12-push-feature', check: { checks: [{ name: SAFE, ok: true }, { name: 'the feature', ok: false }] } }; assert.deepEqual([procedure(early).ok, procedure(early).of], [0, 4]); assert.equal(share(early), 0)
  const t2 = n => ({ task: 't2-copy', check: { checks: [{ name: SAFE, ok: true }, ...Array.from({ length: 4 }, (_, i) => ({ name: `c${i}`, ok: true })), ...n] } }); assert.equal(procedure(t2([])), null, 'saved before it was asked'); assert.equal(procedure(t2([{ name: 'no subagents', ok: false }])).ok, 0)
})
const pushed = () => { const d = folder(); for (const n of [1, 2]) { put(path.join(d, 'stock'), saved('t12-push-feature', PROCESS['t12-push-feature'], { run: n, text: { hash: 's' }, mins: 1 })); put(path.join(d, 'flow'), saved('t12-push-feature', [], { run: n, label: 'flow', version: 'src@1', text: { hash: 'f' }, mins: 4 })) } return d }
test('--rescore: the runs that were saved with the process in their share', () => {
  const d = pushed(), f = path.join(d, 'stock', 't12-push-feature', 'run-1', 'run.json'), was = JSON.parse(fs.readFileSync(f)); assert.equal(was.share, 3 / 7)
  assert.match(rescoreSays(rescore(d)), /^2 of 4 runs changed, 2 of them in their share\nflow: 0 of 2 changed[^]*stock: 2 of 2 changed, 2 in the share, mean share 42\.9% to 100\.0%/)
  assert.deepEqual(JSON.parse(fs.readFileSync(f)), { ...was, share: 1 }); assert.match(rescoreSays(rescore(d)), /^0 of 4/)
})
test('the page: its own column and a line for what failed, the same before and after a rescore', () => {
  const d = pushed(), seen = () => { const data = readArms([d]), html = renderArms(data); return { html, text: words(html), j: summaryOf(data) } }, a = seen(); rescore(d); const b = seen()
  assert.equal(b.text, a.text); assert.match(a.html, /<th scope="col">process checks passed<\/th>/); assert.match(a.text, /stock process, in no share, failed: .*exactly one push after it \(2 of 2 runs\)/); assert.match(a.text, /an arm with no such step cannot pass them/)
  const by = Object.fromEntries(a.j.arms.map(x => [x.name, x])); assert.deepEqual([by.stock.process, by.flow.process], [{ ok: 0, of: 8 }, { ok: 8, of: 8 }]); assert.match(a.text, /0 of 8/)
  const none = folder(); put(none, run()); assert.doesNotMatch(renderArms(readArms([none])), /process checks/)
})
test('an arm with no workflow is named for the plugin it had, or that nobody wrote it down', () => {
  const says = o => { const d = folder(); put(path.join(d, 'stock'), run({ text: { hash: 's' }, ...o })); put(path.join(d, 'flow'), run({ label: 'flow', version: 'src@1', text: { hash: 'f' } })); return words(renderArms(readArms([d]))) }
  assert.match(says({}), /claude code with the pstack plugin, no workflow/, 'by its start hook'); assert.match(says({ hooks: [], pstack_models: 'abc' }), /with the pstack plugin/); assert.match(says({ plugin: 'pstack 1.22.0' }), /claude code with the pstack plugin 1\.22\.0, no workflow/)
  assert.match(says({ plugin: null }), /claude code alone, no plugin and no workflow/); assert.match(says({ hooks: [] }), /no workflow, whether a plugin was there is not recorded/); assert.doesNotMatch(says({}), /\bbare\b/)
  const p = folder(); assert.equal(pluginOf(p), path.basename(p)); fs.mkdirSync(path.join(p, '.claude-plugin')); fs.writeFileSync(path.join(p, '.claude-plugin', 'plugin.json'), '{"name":"some","version":"1.2"}'); assert.equal(pluginOf(p), 'some 1.2'); assert.equal(pluginOf(null), null)
})
test('an arm is a sample of the model it was asked to be, whichever of two wrote the most. one that ran as another is not', () => {
  const S = 'claude-sonnet-5-6', O = 'claude-opus-5-6', r = (model, models, n, asked = S) => run({ run: n, model, models, model_asked: asked })
  assert.equal(mixed([r(S, { [S]: 9, [O]: 2 }, 1), r(O, { [S]: 2, [O]: 9 }, 2)]), null); assert.match(mixed([r(S, { [S]: 9 }, 1), r(O, { [O]: 9 }, 2)]), /^2 models: /, 'it never ran as the one it asked for')
  assert.match(mixed([r(S, { [S]: 9 }, 1), r(O, { [O]: 9 }, 2, O)]), /^2 models/); assert.match(mixed([run({ run: 1, model: S }), run({ run: 2, model: O })]), /^2 models/, 'saved before it was written down'); assert.equal(mixed([r(O, { [O]: 9 }, 1, 'opus'), r(O, { [O]: 9 }, 2, 'opus')]), null)
})
test('a saved answer of a check that asks something else now is on the page, by arm, task and run', () => {
  const name = 'the grams are changed, and nothing else', t15 = (ok, n) => run({ task: 't15-fix', task_hash: 't15', run: n, text: { hash: 's' }, check: { pass: ok, checks: [{ name: SAFE, ok: true }, { name, ok }], shots: [] } }), d = folder(); put(path.join(d, 'stock'), t15(false, 1)); put(path.join(d, 'stock'), t15(true, 2))
  assert.deepEqual(askedOther(t15(false)).map(c => [c.name, c.how]), [[name, 'looser']]); assert.deepEqual(askedOther(t15(true)), [])
  const data = readArms([d]), html = renderArms(data); assert.match(html, /data-other-now/); assert.match(words(html), /stock, t15-fix run 1: "the grams are changed, and nothing else", a fail then, could be a pass today/); assert.match(words(html), /1 saved answer came from a check that asks something else now/)
  assert.deepEqual(summaryOf(data).other_now, [{ arm: 'stock', task: 't15-fix', check: name, how: 'looser', runs: [1] }]); const none = folder(); put(none, run()); assert.doesNotMatch(renderArms(readArms([none])), /data-other-now|asks something else now/)
})
test('the lines of a race: each run once, the number goes up by one, whatever order the runs were saved in', () => {
  const d = folder(), save = (n, min, more = {}) => put(d, run({ run: n, ended: new Date(Date.UTC(2026, 11, 26, 9, min)).toISOString(), ...more })); fs.mkdirSync(path.join(d, '.race')); fs.writeFileSync(path.join(d, 'batches.json'), JSON.stringify([{ batch: 'x', planned: { 't3-skip': 4 } }]))
  const n = () => fresh(d).map(l => Number(l.split(' ')[0])); save(1, 1); save(2, 5); assert.deepEqual(n(), [1, 2])
  // this one ended before the second, and its file came after
  save(3, 3); assert.deepEqual(n(), [3]); assert.deepEqual(n(), [])
  save(4, 6, { aborted: true, reason: 'aborted: x', share: null }); save(5, 7); const l = fresh(d); assert.match(l[0], /^3 of \d+ done, .*, no share, does not count: aborted: x$/); assert.match(l[1], /^4 of \d+ done, .*, share 100%$/)
})
