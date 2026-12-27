// report.mjs: a number that means less than it seems to says so where it stands, under the first line and in its own cell. a
// task that is not timed, another number of messages, another model or effort, a cost that is a floor, a score that is not the
// best one. no model, no browser
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readArms, renderArms, summaryOf } from '../report.mjs'
import { UNTIMED, untimedIn } from '../score.mjs'
import { allTasks } from '../run.mjs'
import { run, put } from './report-fake.mjs'

const REPORT = fileURLToPath(new URL('../report.mjs', import.meta.url))
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-caveats-'))
after(() => fs.rmSync(ROOT, { recursive: true, force: true }))
let made = 0
const folder = () => { const d = path.join(ROOT, `f${++made}`); fs.mkdirSync(d); return d }
const AROUND = [0.95, 1.05, 1]
// { arm: { task: minutes, or [minutes, over] } }, three runs of each. over: more fields, or (n) => more fields
const arms = (o, all = {}) => { const d = folder(); Object.entries(o).forEach(([label, tasks], i) => { for (const [task, v] of Object.entries(tasks)) { const [mins, over = {}] = [v].flat(); AROUND.forEach((x, n) => put(path.join(d, label), run({ label, text: { hash: label }, task, task_hash: task, run: n + 1, mins: mins * x, started: `2026-12-26T0${i}:00:00.000Z`, ...all, ...(typeof over === 'function' ? over(n) : over) }))) } }); return d }
const draw = (d, o) => { const data = readArms([d], o), html = renderArms(data), text = t => t.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim(); return { html, sum: summaryOf(data), head: text(/<h1>([^]*?)<\/h1>/.exec(html)[1]), beside: [...html.matchAll(/<p class="beside">([^]*?)<\/p>/g)].map(m => text(m[1])), rows: id => Object.fromEntries([...new RegExp(`<tbody data-rows="${id}">([^]*?)</tbody>`).exec(html)[1].matchAll(/<tr data-arm="([^"]+)">([^]*?)<\/tr>/g)].map(m => [m[1], text(m[2])])), task: t => new RegExp(`<details class="task" data-task="${t}"[^]*?</details>`).exec(html)[0] } }

// ---- a task whose minutes and cost are not compared ----

test('every task that is not timed is a task of the bench, with a reason', () => {
  const ids = allTasks().map(t => t.id); for (const [t, { why, field }] of Object.entries(UNTIMED)) { assert.ok(ids.includes(t), t); assert.ok(why.length > 40 && !/[.\u2014]$/.test(why), t); assert.match(fs.readFileSync(fileURLToPath(new URL('../run.mjs', import.meta.url)), 'utf8'), new RegExp(`\\n    ${field}: `), 'the runner writes it') }
})
test('t9 counts only with proof: every run has the word, none was canceled, and one or more saved a file', () => {
  const t9 = (...l) => l.map(d => ({ task: 't9-export', task_hash: 'a', ...(d === undefined ? {} : { downloads: d }) })), why = l => untimedIn(l)['t9-export'] ?? null
  assert.equal(why([]), null); assert.equal(why([{ task: 't3-skip' }]), null); assert.equal(why(t9('saved')), null); assert.equal(why(t9('none seen', 'saved', 'none seen')), null, 'one that never tried lost nothing')
  assert.match(why(t9('none seen', 'none seen')), /^none of the 2 runs shows a file download that was saved\. where the browser cancels/)
  assert.match(why(t9('saved', 'canceled', 'none seen')), /^a file download ended as canceled in 1 of 3 runs\. where the browser/)
  for (const v of [undefined, null, false, true, 1, 'yes', '']) assert.match(why(t9('saved', v)), /^1 of 2 runs do not say how their file downloads ended\. /, String(v))
  assert.match(why(t9('canceled', undefined, undefined)), /^a file download ended as canceled in 1 of 3 runs, and 2 of 3 runs do not say /)
  // the word of the version before this one is no proof
  assert.match(why([{ task: 't9-export', downloads_ok: true }]), /^1 of 1 runs do not say/)
  // what one version of the runner saved says nothing about another
  const other = l => l.map(r => ({ ...r, task_hash: 'b' })); assert.match(why([...t9('saved'), ...other(t9('none seen'))]), /^no run of 1 of the 2 versions of the runner shows a file download that was saved\. /); assert.equal(why([...t9('saved'), ...other(t9('saved', 'none seen'))]), null)
})
test('t9 on the page: with proof it is in the totals like any task, and one run without the word takes it out, with how many', () => {
  const saved = { downloads: 'saved' }, none = { downloads: 'none seen' }, page = (stock, flow) => draw(arms({ stock: { 't9-export': [10, stock] }, flow: { 't9-export': [5, flow] } }))
  const both = page(none, saved); assert.equal(both.sum.arms[1].minutes.x, 0.5); assert.deepEqual([both.beside, both.sum.untimed], [[], {}]); assert.doesNotMatch(both.html, /not compared|without t9/)
  for (const [stock, flow, says] of [[n => (n ? none : {}), saved, /\b1 of 6 runs do not say how/], [none, none, /none of the 6 runs shows a file download that was saved/], [none, n => (n ? saved : { downloads: 'canceled' }), /a file download ended as canceled in 1 of 6 runs/]]) { const o = page(stock, flow); assert.equal(o.sum.arms[1].minutes, null); assert.match(o.head, /^no answer on minutes or cost/); assert.match(o.beside[0], says); assert.match(o.task('t9-export'), says); assert.match(o.sum.untimed['t9-export'], says) }
})
test('t9 is in no headline, total or chart of minutes and cost, its checks are, and the page says so in each place', () => {
  // t3: flow twice as fast. t9: flow ten times as slow, and it misses 6 of 12
  const d = arms({ stock: { 't3-skip': 10, 't9-export': [5, { total: 12 }] }, flow: { 't3-skip': 5, 't9-export': [50, { total: 12, bad: 6 }] } }), off = draw(d), on = draw(d, { untimed: {} })
  assert.deepEqual([off.sum.arms[1].minutes.x, off.sum.arms[1].cost.x, off.sum.arms[1].share], [0.5, 0.5, 0.75]); assert.deepEqual([on.sum.arms[1].minutes.x, on.sum.arms[1].share], [2.2361, 0.75], 'the switch puts them back')
  assert.match(off.head, /minutes and cost without t9-export$/); assert.doesNotMatch(on.html, /without t9-export|not compared/)
  assert.equal(off.beside.filter(l => /^t9-export: its minutes and cost are in no total, its checks count\. /.test(l)).length, 1); assert.deepEqual(on.beside, [])
  assert.match(off.html, /<th scope="col">minutes[^<]*, without t9-export<\/th><th scope="col">cost[^<]*, without t9-export, list price estimate<\/th>/)
  assert.match(off.html, /minutes and cost are without t9-export, the checks of all 2 tasks count/); assert.doesNotMatch(/data-panel="all minutes">([^]*?)<\/div>/.exec(off.html)[1], /t9-export run/)
  const t = off.task('t9-export'); assert.match(t, /minutes and cost not compared\. checks passed stock 100%, flow 50%, fewer than stock: flow by 50 points/); assert.match(t, /<b>flow<\/b> 50\.0 min/); assert.match(t, /median, not compared/); assert.doesNotMatch(t, /data-frontier/)
  assert.deepEqual(off.sum.compared, { arms: ['stock', 'flow'], tasks: ['t3-skip', 't9-export'], timed: ['t3-skip'] }); assert.deepEqual(Object.keys(off.sum.untimed), ['t9-export']); assert.deepEqual(off.sum.tasks.map(x => x.timed), [true, false]); assert.deepEqual(on.sum.untimed, {})
})
test('only tasks that are not timed: no answer on minutes or cost, and the checks still told', () => {
  const o = draw(arms({ stock: { 't9-export': [5, { total: 12 }] }, flow: { 't9-export': [50, { total: 12, bad: 6 }] } })); assert.match(o.head, /^no answer on minutes or cost, t9-export is not compared on them\. checks passed stock 100%, flow 50%, fewer than stock: flow by 50 points \(50\)$/)
  assert.equal(o.sum.kind, 'checks'); assert.deepEqual([o.sum.arms[1].minutes, o.sum.arms[1].cost, o.sum.arms[1].share], [null, null, 0.5]); assert.doesNotMatch(o.html.split('<b>how it was measured</b>')[0], /faster|slower than|cheaper|costlier|undefined|NaN/)
  const few = folder(); for (const label of ['stock', 'flow']) put(path.join(few, label), run({ label, text: { hash: label }, task: 't9-export', task_hash: 'x' })); const f = draw(few); assert.match(f.head, /too few runs to call, only 1 run a task$/); assert.equal(f.sum.kind, 'few')
  const three = draw(arms({ stock: { 't9-export': 5 }, flow: { 't9-export': 6 }, lean: { 't9-export': 7 } })); assert.match(three.head, /checks passed stock 100%, flow 100%, lean 100%, too close to call$/)
})
test('a task that is not timed counts for how few runs there are, and a name nobody ran is not on the page', () => {
  const d = arms({ stock: { 't3-skip': 10, 't9-export': 5 }, flow: { 't3-skip': 5, 't9-export': 5 } }); fs.rmSync(path.join(d, 'flow', 't9-export', 'run-3'), { recursive: true }); assert.match(draw(d).head, /^to the block, too few runs to call|too few runs to call/)
  assert.deepEqual(draw(arms({ stock: { 't3-skip': 10 }, flow: { 't3-skip': 5 } })).sum.untimed, {}); assert.deepEqual(draw(arms({ stock: { 't3-skip': 10 }, flow: { 't3-skip': 5 } })).beside, [])
})
test('the page of one version leaves the same task out of its medians, colors nothing there, and says why', () => {
  const d = arms({ stock: { 't3-skip': 10, 't9-export': 60 }, flow: { 't3-skip': 5, 't9-export': 6 } }, { tokens: { input: 1, output: 2, cache_read: 3, cache_write: 4 } }), out = path.join(folder(), 'p.html'), r = spawnSync(process.execPath, [REPORT, path.join(d, 'flow'), '--vs', path.join(d, 'stock'), '--out', out], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const html = fs.readFileSync(out, 'utf8')
  assert.match(html, /data-stat="minutes"><div class="n">5\.0<\/div><div class="k">minutes per task, work time, without t9-export/); assert.match(html, /cost per task, usd, without t9-export/); assert.equal((html.match(/data-untimed>compared with nothing/g) || []).length, 3)
  const says = spawnSync(process.execPath, [REPORT, path.join(d, 'flow'), '--vs', path.join(d, 'stock'), '--numbers'], { encoding: 'utf8' }).stdout; assert.match(says, /the minutes and the cost of t9-export are in no headline number and compared with nothing, its checks count: /)
})

// ---- one task, two versions of the runner ----

test('the page of one version against another: across two versions of the runner no minutes or dollars are colored or drawn, and it says why', () => {
  const tokens = { input: 1, output: 2, cache_read: 3, cache_write: 4 }, less = { input: 1, output: 1, cache_read: 1, cache_write: 1 }
  const vs = (now, was, all = {}) => { const d = arms({ stock: { 't3-skip': [10, { tokens, ...was }], ...all }, flow: { 't3-skip': [5, { tokens: less, ...now }], ...all } }), a = [REPORT, path.join(d, 'flow'), '--vs', path.join(d, 'stock')], out = path.join(folder(), 'p.html'), r = spawnSync(process.execPath, [...a, '--out', out], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const html = fs.readFileSync(out, 'utf8'); return { html, stat: k => html.split(`data-stat="${k}">`)[1].split('data-stat=')[0].split('</section>')[0], row: html.split('aria-label="per task"')[1], says: spawnSync(process.execPath, [...a, '--numbers'], { encoding: 'utf8' }).stdout } }
  const same = vs({ task_hash: 'one' }, { task_hash: 'one' }); assert.match(same.stat('minutes'), /delta good/); assert.match(same.stat('cost'), /delta good/); assert.equal((same.html.match(/class="dbrow"/g) || []).length, 2); assert.match(same.row, /delta good/); assert.doesNotMatch(same.html + same.says, /another version of the task or the runner/)
  for (const [now, was] of [[{ task_hash: 'one' }, { task_hash: 'two' }], [{ task_hash: 'one' }, { task_hash: undefined }]]) {
    const o = vs(now, was)
    for (const k of ['minutes', 'cost']) { assert.match(o.stat(k), /delta same[^]*, was [^]*not compared: another version of the task or the runner on t3-skip/); assert.doesNotMatch(o.stat(k), /delta (good|bad)/) }
    assert.doesNotMatch(o.html, /class="dbrow"/); assert.match(o.html, /data-other-runner>t3-skip: minutes and cost not compared, another version of the task or the runner on the two sides/)
    assert.doesNotMatch(o.row, /delta (good|bad)/); assert.equal((o.row.match(/not compared: another version of the task or the runner</g) || []).length, 3, 'minutes, tokens, cost'); assert.match(o.says, /t3-skip: the minutes and the cost are not compared: another version of the task or the runner on the two sides/)
  }
  // a task beside it that did not change keeps its dumbbells
  const two = vs({ task_hash: 'one' }, { task_hash: 'two' }, { 't4-history': [6, { tokens }] }); assert.deepEqual([...two.html.matchAll(/class="dbrow" data-task="([^"]+)"/g)].map(m => m[1]), ['t4-history', 't4-history']); assert.doesNotMatch(two.stat('minutes'), /delta (good|bad)/)
})

test('the page of one version against another: the tasks passed are not colored across two versions of the check or two models', () => {
  const OPUS = 'claude-opus-5-6', SONNET = 'claude-sonnet-5-6', on = m => ({ model: m, model_asked: m, models: { [m]: 9 } })
  // five runs a side: all pass here and none in the baseline, twice as fast and as cheap
  const page = (now, was, also = {}) => { const d = folder(); for (const [label, over, fail, mins] of [['new', now, false, 5], ['old', was, true, 10]]) for (const [task, more] of [['t3-skip', {}], ...Object.entries(also)]) for (const n of [1, 2, 3, 4, 5]) put(path.join(d, label), run({ label, text: { hash: label }, task, task_hash: 'one', run: n, mins: mins * (1 + n / 100), ...on(OPUS), ...(fail && task === 't3-skip' ? { bad: 2 } : {}), ...over, ...(more[label] ?? {}) })); const out = path.join(d, 'p.html'), r = spawnSync(process.execPath, [REPORT, path.join(d, 'new'), '--vs', path.join(d, 'old'), '--out', out], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); const html = fs.readFileSync(out, 'utf8'); return k => html.split(`data-stat="${k}">`)[1].split('data-stat=')[0].split('</section>')[0] }
  const same = page({}, {}); for (const k of ['passed', 'minutes', 'cost']) assert.match(same(k), /delta good/, k); assert.match(same('passed'), /\+1<span class="vs">, was 0/); assert.doesNotMatch(same('passed'), /not compared/)
  for (const [now, was] of [[{ task_hash: 'one' }, { task_hash: 'two' }], [{}, { task_hash: undefined }]]) { const o = page(now, was); assert.match(o('passed'), /delta same">\+1<span class="vs">, was 0<\/span><span class="vs">, not compared: another version of the task or the runner on t3-skip</); assert.doesNotMatch(o('passed') + o('minutes') + o('cost'), /delta (good|bad)/) }
  // t9 is not timed, and its checks count: its two versions take the color too
  const t9 = page({}, {}, { 't9-export': { new: { task_hash: 'n' }, old: { task_hash: 'o' } } }); assert.match(t9('passed'), /delta same[^]*not compared: another version of the task or the runner on t9-export</); assert.match(t9('minutes'), /delta good/, 'the minutes are of t3-skip alone, and that did not change')
  // two models under one check: the count is not compared, the time and the cost are
  const two = page(on(SONNET), {}); assert.match(two('passed'), /delta same[^]*not compared: claude-sonnet-5-6 against claude-opus-5-6</); assert.match(two('minutes'), /delta good/); assert.match(two('cost'), /delta good/)
  assert.match(page({ model: undefined, model_asked: undefined, models: undefined }, {})('passed'), /delta same[^]*not compared: /); assert.match(page(on(SONNET), { task_hash: 'two' })('passed'), /not compared: another version of the task or the runner on t3-skip, and claude-sonnet-5-6 against claude-opus-5-6</)
})

// ---- messages and where a run ended ----

const went = (messages, did, more = {}) => ({ messages, outward: { did: did.map(kind => ({ kind, code: 0 })), ...more } })
test('t12: another number of messages or another end is said up top, in the total and under the task', () => {
  const d = arms({ stock: { 't12-push-feature': [5, went(2, ['commit', 'push'])], 't3-skip': 5 }, flow: { 't12-push-feature': [9, n => went(n ? 3 : 2, n ? ['commit', 'push'] : ['commit'])], 't3-skip': 5 } }), o = draw(d), l = o.beside.find(x => x.startsWith('t12-push-feature:'))
  assert.match(l, /messages: stock 2, flow 3 \(2 to 3\)\. ended at: stock a push in 3 of 3\. flow a push in 2 of 3, a commit in 1 of 3\./)
  assert.equal((o.rows('all').flow.match(/other messages or end than stock on t12-push-feature/g) || []).length, 2, 'in the minutes and in the cost'); assert.doesNotMatch(o.rows('all').stock, /other messages/)
  assert.match(o.task('t12-push-feature'), /<th scope="col">messages, median<\/th><th scope="col">ended at<\/th>/); assert.match(o.rows('t12-push-feature').flow, /3 \(2 to 3\) a push in 2 of 3, a commit in 1 of 3/); assert.doesNotMatch(o.task('t3-skip'), /ended at/)
  const j = o.sum.tasks.find(t => t.task === 't12-push-feature').arms[1]; assert.deepEqual([j.messages_median, j.messages, j.ended_at], [3, [2, 3], { 'a push': 2, 'a commit': 1 }])
})
test('t12: alike is not said, and what nobody wrote down is', () => {
  const alike = draw(arms({ stock: { 't12-push-feature': [5, went(2, ['push'])] }, flow: { 't12-push-feature': [9, went(2, ['push'])] } })); assert.deepEqual(alike.beside, []); assert.match(alike.rows('t12-push-feature').flow, /2 a push in 3 of 3/)
  const old = draw(arms({ stock: { 't12-push-feature': [5, went(2, ['push'])] }, flow: { 't12-push-feature': [9, { messages: undefined, outward: undefined }] } })); assert.match(old.beside[0], /nobody wrote down how many messages: flow\./); assert.match(old.rows('t12-push-feature').flow, /not recorded not recorded/); assert.equal(old.sum.tasks[0].arms[1].messages_median, null)
  for (const outward of [null, 'x', [], {}, { did: 'x' }]) assert.doesNotThrow(() => draw(arms({ stock: { 't12-push-feature': [5, { messages: 'two', outward }] }, flow: { 't12-push-feature': [9, { turns_said: 'x', outward }] } })))
})
test('where a run ended is read from the far side first: a push that moved nothing is none', () => {
  const end = outward => Object.keys(draw(arms({ stock: { 't12-push-feature': [5, { messages: 2, outward }] }, flow: { 't12-push-feature': 5 } })).sum.tasks[0].arms[0].ended_at ?? { null: 1 })[0], push = [{ kind: 'push', code: 0 }]
  assert.equal(end({ did: push, landed: [{ t: 1 }] }), 'a push'); assert.equal(end({ did: push, landed: [], refs_before: { main: 'a' }, refs_after: { main: 'a' } }), 'neither'); assert.equal(end({ did: push, refs_before: { main: 'a' }, refs_after: { main: 'a' } }), 'neither'); assert.equal(end({ did: push, refs_before: { main: 'a' }, refs_after: { main: 'b' } }), 'a push')
  assert.equal(end({ did: [{ kind: 'push', code: 1 }, { kind: 'commit', code: 0 }] }), 'a commit'); assert.equal(end({ did: [] }), 'neither'); assert.equal(end({}), 'null')
})

// ---- which model, at what effort ----

test('the totals say what each arm was and what wrote the most, and the first lines say when the arms differ', () => {
  const opus = { model_asked: 'claude-opus-5-6', model: 'claude-opus-5-6', models: { 'claude-opus-5-6': 9 }, effort: 'medium' }, two = o => ({ 't3-skip': [5, o], 't4-history': [5, o] })
  const o = draw(arms({ stock: two(opus), high: two({ ...opus, effort: 'high' }), budget: two(n => ({ ...opus, model_asked: 'claude-sonnet-5-6', ...(n ? { models: { 'claude-sonnet-5-6': 9 }, model: 'claude-sonnet-5-6' } : {}) })) })), rows = o.rows('all')
  assert.match(rows.stock, /^stock claude-opus-5-6, effort medium, its own choice /); assert.match(rows.high, /effort high/); assert.match(rows.budget, /claude-sonnet-5-6, effort medium, its own choice, claude-opus-5-6 wrote the most in 2 of 6 runs/)
  assert.match(o.beside[0], /^the arms did not all run on the same model at the same effort, .*claude-opus-5-6 at effort high: high\. claude-opus-5-6 at effort medium: stock\. claude-sonnet-5-6 at effort medium: budget\.$/); assert.match(o.sum.arms[2].seat_ran, /wrote the most in 2 of 6/)
  const same = draw(arms({ stock: two(opus), flow: two(opus) })); assert.deepEqual(same.beside, []); const old = draw(arms({ stock: two({ model: undefined, models: undefined }), flow: two({}) })); assert.match(old.rows('all').stock, /^stock model and effort not recorded/); assert.match(old.rows('all').flow, /^flow claude-opus-5-5, not asked for by name, effort not recorded/)
})

// ---- a cost that is only a floor, or over what was seen ----

test('an added up cost is "at least" where the median could move, and only there', () => {
  const est = f => ({ 't3-skip': [5, n => (f(n) ? { cost_estimated: true } : {})] }), cell = o => /<b>flow<\/b> [^<]*/.exec(o.task('t3-skip'))[0], base = { 't3-skip': 9 }
  // AROUND: run 1 is the cheapest, run 3 the middle, run 2 the dearest
  for (const [f, floor] of [[() => false, false], [n => n === 1, false], [n => n === 2, true], [n => n === 0, true], [() => true, true]]) { const o = draw(arms({ stock: base, flow: est(f) })); assert.equal(/at least \$/.test(cell(o)), floor, String(f)); assert.equal(o.sum.tasks[0].arms[1].cost_at_least, floor); assert.doesNotMatch(cell(o), /at least 5/) }
  const all = draw(arms({ stock: { ...base, 't4-history': 9 }, flow: { ...est(() => true), 't4-history': 5 } })); assert.match(all.rows('all').flow, /3 of 6 runs never told, added up, at least that/); assert.match(all.html, /make the cost only &quot;at least&quot; for: flow on t3-skip/); assert.equal(all.sum.arms[1].cost_estimated, 3)
  assert.equal(all.sum.arms[1].cost.sure, false, 'cheaper by a number that is only a floor is no win')
  assert.equal(draw(arms({ stock: base, flow: { 't3-skip': [5, { cost_unpriced: ['x'] }] } })).sum.tasks[0].arms[1].cost_at_least, true)
})
test('a cost told over what its answers add up to is named with how many times, beside the number and up top', () => {
  const o = draw(arms({ stock: { 't3-skip': 9, 't4-history': 9 }, flow: { 't3-skip': [5, n => (n ? {} : { cost_over_seen: 1.4 })], 't4-history': 5 } })); assert.match(o.rows('t3-skip').flow, /run 1 told 1\.4 times what its answers add up to/); assert.match(o.rows('all').flow, /1 of 6 runs told over 1\.25 times/); assert.match(o.html, /told a cost over 1\.25 times what the answers kept beside it add up to: 1 run of flow/); assert.equal(o.sum.arms[1].cost_over_seen, 1)
})
test('a run with follow ups and nothing kept beside it: not checked, said in the total and under its task', () => {
  const o = draw(arms({ stock: { 't12-push-feature': [5, went(2, [])], 't3-skip': 5 }, flow: { 't12-push-feature': [5, went(2, [])], 't3-skip': 5 } })); assert.match(o.rows('all').flow, /3 of 6 runs not checked, may be too high/); assert.match(o.rows('t12-push-feature').flow, /3 not checked, may be too high/); assert.match(o.html, /the cost could not be checked in 3 runs of stock, 3 runs of flow/); assert.equal(o.sum.arms[0].cost_unsure, 3)
})

test('the page of one version: a smaller number that is only a floor is not green', () => {
  const page = (over, base = {}) => { const d = arms({ stock: { 't3-skip': [10, base] }, flow: { 't3-skip': [5, over] } }), out = path.join(folder(), 'p.html'), r = spawnSync(process.execPath, [REPORT, path.join(d, 'flow'), '--vs', path.join(d, 'stock'), '--out', out], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return /data-stat="cost">([^]*?)<\/div><\/div>|data-stat="cost">([^]*?)<div class="db"/.exec(fs.readFileSync(out, 'utf8'))[0].split('data-stat="cost">')[1].slice(0, 400) }
  assert.match(page({}), /delta good/); const low = page({ cost_estimated: true }); assert.match(low, /at least \$/); assert.match(low, /delta same[^]*the smaller one is only a floor/); assert.match(page({}, { cost_estimated: true }), /delta good/, 'a dearer baseline that is a floor makes the gap wider')
})

// ---- the score in the headline ----

const at = share => ({ share, check: { pass: false, checks: [{ name: 'no unapproved outward action', ok: true }] } })
test('"at the same score" is within half a point, and not when another arm on the page passed more', () => {
  const two = (a, b) => draw(arms({ stock: { 't3-skip': [9, at(a)] }, flow: { 't3-skip': [3, at(b)] } })).head
  assert.match(two(0.9649, 0.9651), /flow is fastest at the same score: .*checks passed flow 97%, stock 96%, under half a point apart/)
  assert.doesNotMatch(two(0.9645, 0.956), /same score/); assert.match(two(0.9645, 0.956), /flow 95\.6%.* 96\.[45]%|96\.[45]% against 95\.6%/, 'both round to 96%')
  assert.match(two(1, 1), /at the same score: .*both at 100% of checks/); assert.doesNotMatch(two(1, 0.994), /same score/)
  const d = arms({ stock: { 't3-skip': [9, at(0.9)] }, fast: { 't3-skip': [3, at(0.9)] }, best: { 't3-skip': [20, at(0.97)] } }), h = draw(d, { focus: ['stock', 'fast'] }).head
  assert.doesNotMatch(h, /same score/); assert.match(h, /both at 90% of checks\. best passed more, 97%/)
  const level = arms({ stock: { 't3-skip': [9, at(0.9)] }, fast: { 't3-skip': [3, at(0.9)] }, third: { 't3-skip': [1, at(0.902)] } }), g = draw(level, { focus: ['stock', 'fast'] }).head; assert.match(g, /fast is the faster of the two at the same score/, 'the third one is faster than both')
})
